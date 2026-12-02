"""Corpus indexing, retrieval and citations (Amendment A1 §6.6, §6.7, §6.10).

``index`` loads the corpus and runs the gate, writes each destination in one transaction, then
embeds what is missing, one transaction per batch; none stays open across a provider call.
``retrieve`` embeds the query once, then runs the two similarity queries in one transaction. It
never raises for a retrieval failure: it answers ``lexical_fallback`` (§6.11, IMD-112).
``resolve_sources`` turns saved citations into their provenance on read.
"""

import asyncio
import logging
import math
import time
from collections.abc import Callable, Mapping, Sequence
from contextlib import AbstractAsyncContextManager
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Final, Literal
from uuid import UUID

from sqlalchemy import Row
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.errors import ProviderError, ProviderQuotaExhausted, ProviderRateLimited
from app.ai.factory import get_provider
from app.ai.providers.base import ModelProvider
from app.core.config import get_settings
from app.db.session import transaction
from app.livedata.providers.base import GuideSourceProvider, LiveDataError, WikiSection
from app.places import service as places_service
from app.places.schemas import Destination
from app.rag import documents as corpus
from app.rag import guides as guide_gate
from app.rag import live_guides, mmr, repository
from app.rag.constants import (
    RAG_EMBED_BACKOFF_S,
    RAG_EMBED_BATCH,
    RAG_EMBED_BUDGET_S,
    RAG_EMBED_PACE_S,
    RAG_GUIDE_CANDIDATES,
)
from app.rag.documents import CorpusDocument
from app.rag.guides import Guide, GuideFinding
from app.rag.mmr import RetrievedChunk

logger = logging.getLogger(__name__)

Sessions = Callable[[], AbstractAsyncContextManager[AsyncSession]]

SAMPLE_ENVIRONMENTS: Final = frozenset({"local", "test"})  # IMD-15
NOT_A_GUIDE: Final = "quality_report.md"
EXIT_OK: Final = 0
EXIT_GATE: Final = 1
EXIT_PROVIDER: Final = 3


RetrievalMode = Literal["vector", "lexical_fallback"]


@dataclass(frozen=True)
class RetrievalContext:
    destination_id: UUID
    query_text: str
    place_ids: Sequence[UUID]  # the candidates that passed the hard filters


@dataclass(frozen=True)
class RetrievalResult:
    mode: RetrievalMode
    embedding_model_id: str | None
    place_similarity: Mapping[UUID, float]
    place_best_chunk: Mapping[UUID, RetrievedChunk]
    guide_passages: Sequence[RetrievedChunk]
    retrieval_ms: int


class UnknownDestinationError(Exception):
    """``--destination`` names no active destination (exit 2)."""


@dataclass
class IndexReport:
    strict: bool = False
    documents: int = 0
    chunks: int = 0
    embedded: int = 0
    queued: int = 0  # chunks left without a vector for a later run (budget spent or provider down)
    inactive: int = 0
    findings: list[GuideFinding] = field(default_factory=list)
    provider_failed: bool = False
    paused_until: datetime | None = None  # internal round state; not an API or schema field

    @property
    def warnings(self) -> int:
        return sum(finding.severity == "warning" for finding in self.findings)

    @property
    def errors(self) -> int:
        return sum(finding.severity == "error" for finding in self.findings)

    @property
    def exit_code(self) -> int:
        if self.strict and self.errors:
            return EXIT_GATE
        return EXIT_PROVIDER if self.provider_failed or self.queued else EXIT_OK


@dataclass(frozen=True)
class _EmbeddingPause:
    until: datetime
    queued: int


# One process, as the import scheduler (IMD-12). Shared across imports and re-embed rounds,
# scoped to the embedding provider/model so another provider can still make progress.
_embedding_pauses: dict[tuple[str, str], _EmbeddingPause] = {}


def _utc_now() -> datetime:
    return datetime.now(UTC)


def _embedding_pause(provider: ModelProvider) -> _EmbeddingPause | None:
    key = (provider.name, provider.embedding_model_id)
    pause = _embedding_pauses.get(key)
    if pause is not None and _utc_now() >= pause.until:
        del _embedding_pauses[key]
        return None
    return pause


def _pause_embeddings(
    provider: ModelProvider,
    error: ProviderQuotaExhausted | ProviderRateLimited,
    report: IndexReport,
) -> None:
    now = _utc_now().astimezone(UTC)
    delay = error.retry_after_s
    until = (
        now + timedelta(seconds=delay)
        if delay is not None and math.isfinite(delay) and delay > 0
        else (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    )
    _embedding_pauses[(provider.name, provider.embedding_model_id)] = _EmbeddingPause(
        until, report.queued
    )
    report.paused_until = until
    logger.warning(
        "embeddings incomplete (%s): embedded=%d queued=%d; re-embedding paused until %s",
        error.failure_reason,
        report.embedded,
        report.queued,
        until.isoformat(),
    )


@dataclass(frozen=True)
class _Loaded:
    destination: Destination
    places: list[tuple[CorpusDocument, UUID]]  # with the place's data source
    guides: list[tuple[CorpusDocument, Guide]]

    def keys(self) -> set[str]:
        return {doc.doc_key for doc, _ in self.places} | {doc.doc_key for doc, _ in self.guides}


def data_root() -> Path:
    """``data/`` beside the working directory (image) or above it (``make`` runs in apps/api)."""
    cwd = Path.cwd()
    return next((p / "data" for p in (cwd, *cwd.parents) if (p / "data").is_dir()), cwd / "data")


def _guide_dir(root: Path, destination: Destination) -> Path:
    if destination.is_sample:
        return root / "fixtures" / destination.slug / "guides"
    return root / "guides" / destination.slug


def _read_guides(
    root: Path, destination: Destination, *, today: date, strict: bool
) -> tuple[list[tuple[str, Guide]], list[GuideFinding]]:
    """(file stem, guide) of the files that pass the gate, and the findings of all of them."""
    sample_allowed = get_settings().app_env in SAMPLE_ENVIRONMENTS
    passed: list[tuple[str, Guide]] = []
    findings: list[GuideFinding] = []
    for path in sorted(_guide_dir(root, destination).glob("*.md")):
        if path.name == NOT_A_GUIDE:
            continue
        name = str(path.relative_to(root))
        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            findings.append(GuideFinding(name, 1, "error", "not_utf8"))
            continue
        guide, found = guide_gate.check_guide(
            name,
            text,
            today=today,
            strict=strict,
            sample_fixture=destination.is_sample,
            sample_allowed=sample_allowed,
        )
        findings += found
        if guide is not None:
            passed.append((path.stem, guide))
    return passed, findings


async def _load(
    session: AsyncSession,
    destination: Destination,
    root: Path,
    report: IndexReport,
    terms: dict[str, tuple[str, str | None]],
    *,
    today: date,
    strict: bool,
) -> _Loaded:
    """``terms`` carries the source terms of this run across destinations."""
    read, findings = _read_guides(root, destination, today=today, strict=strict)
    stored = await places_service.data_source_terms(
        session, sorted({guide.source_name for _, guide in read})
    )
    terms.update(stored)
    kept, conflicts = guide_gate.check_sources([guide for _, guide in read], terms)
    terms.update({guide.source_name: (guide.licence, guide.attribution_text) for guide in kept})
    report.findings += findings + conflicts

    places = [
        (
            corpus.place_document(
                place.id,
                place.name,
                place.category,
                place.tags,
                place.description,
                place.address,
                retrieved_on,
            ),
            place.source_id,
        )
        for place, retrieved_on in await places_service.active_places_with_source_date(
            session, destination.id
        )
    ]
    guides = [
        (corpus.guide_document(destination.slug, stem, guide), guide)
        for stem, guide in read
        if guide in kept
    ]
    return _Loaded(destination, places, guides)


async def _write(session: AsyncSession, loaded: _Loaded) -> None:
    destination_id = loaded.destination.id
    for document, source_id in loaded.places:
        await repository.save_document(session, destination_id, document, source_id)
    for document, guide in loaded.guides:
        source_id = await places_service.ensure_data_source(
            session,
            guide.source_name,
            guide.source_type,
            guide.licence,
            guide.url,
            guide.retrieved_on,
            guide.attribution_text,
        )
        await repository.save_document(session, destination_id, document, source_id)
    await repository.deactivate_missing(session, destination_id, loaded.keys())


async def _embed(
    provider: ModelProvider,
    sessions: Sessions,
    destination_ids: Sequence[UUID],
    report: IndexReport,
    *,
    missing_only: bool = False,
    budget_s: float = RAG_EMBED_BUDGET_S,
) -> None:
    """Paced batches (D3): a 429 is waited out and the batch retried while the budget lasts.

    What is not embedded when the budget runs out stays without a vector (``report.queued``); a
    later run (``embed_queued``, the import CLI, ``make rag-index``) picks it up.
    """
    async with sessions() as session:
        pending = await repository.pending_chunks(
            session, provider.embedding_model_id, destination_ids, missing_only=missing_only
        )
    if pause := _embedding_pause(provider):
        report.queued = len(pending)
        report.provider_failed = True
        report.paused_until = pause.until
        return
    deadline = time.monotonic() + budget_s
    start = limited = 0
    last_limited: ProviderRateLimited | None = None
    while start < len(pending):
        report.queued = len(pending) - start
        if time.monotonic() >= deadline:
            if limited >= 2 and last_limited is not None:
                _pause_embeddings(provider, last_limited, report)
                report.provider_failed = True
            return
        batch = pending[start : start + RAG_EMBED_BATCH]
        try:
            result = await provider.embed_texts(
                [content for _, content, _ in batch],
                "document",
                titles=[title for _, _, title in batch],
            )
        except ProviderRateLimited as exc:
            wait = max(RAG_EMBED_BACKOFF_S * 2**limited, exc.retry_after_s or 0.0)
            limited += 1
            last_limited = exc
            if time.monotonic() + wait >= deadline:
                if limited >= 2 or exc.retry_after_s:
                    _pause_embeddings(provider, exc, report)
                raise
            await asyncio.sleep(wait)
            continue
        except ProviderQuotaExhausted as exc:
            _pause_embeddings(provider, exc, report)
            raise
        async with sessions() as session:
            await repository.store_embeddings(
                session, [chunk_id for chunk_id, _, _ in batch], result.vectors, result.model_id
            )
        report.embedded += len(batch)
        start += len(batch)
        limited = 0
        last_limited = None
        if start < len(pending):
            await asyncio.sleep(RAG_EMBED_PACE_S)
    report.queued = 0


@dataclass(frozen=True)
class LiveIndexReport:
    """What one live index write stored (A2 §6.5); counts only, safe to log."""

    place_documents: int
    guide_documents: int
    chunks: int
    dropped_paragraphs: int
    skipped_sections: int
    guides_capped: int  # guide documents left out by the per-destination or the global cap
    deactivated_destinations: int  # expired live destinations whose chunks made room


async def fetch_live_guides(
    provider: GuideSourceProvider, destination: Destination
) -> list[WikiSection]:
    """The guide sections of a live destination; best effort, outside any transaction.

    A guide source failure stores the places without guides and never fails the import (the
    places are the import; guides only add passages).
    """
    try:
        return await provider.fetch(
            destination.name, destination.center.lat, destination.center.lon
        )
    except LiveDataError as exc:
        logger.warning("live guides for %s not fetched: %s", destination.id, type(exc).__name__)
        return []


async def index_live_destination(
    session: AsyncSession,
    destination: Destination,
    guide_sections: Sequence[WikiSection],
    *,
    retrieved_on: date,
    now: datetime,
) -> LiveIndexReport:
    """Write the place and guide documents of one live destination in one load (A2 §6.5).

    Runs in the caller's transaction; embeddings come after it (``embed_destinations``). Places and
    guides share one key set, so the deactivation of documents that left the corpus touches
    neither the destination's other kind nor any other destination. Caps (IMD-107): at most 400
    chunks for the destination, place documents first; when all active chunks would pass 5,000,
    the oldest expired live destinations are deactivated first, and if that is not enough the
    places are stored without guides.
    """
    places = [
        (
            live_guides.live_place_document(
                corpus.place_document(
                    place.id,
                    place.name,
                    place.category,
                    place.tags,
                    place.description,
                    place.address,
                    source_date,
                )
            ),
            place.source_id,
        )
        for place, source_date in await places_service.active_places_with_source_date(
            session, destination.id
        )
    ]
    place_chunks = live_guides.chunk_count(doc for doc, _ in places)
    built = live_guides.build_guides(destination.slug, guide_sections, retrieved_on)
    guides = live_guides.cap_guides(place_chunks, built.guides)

    others = await repository.count_active_chunks(session, excluding=destination.id)
    deactivated = 0
    needed = place_chunks + live_guides.chunk_count(doc for doc, _ in guides)
    if others + needed > live_guides.RAG_MAX_ACTIVE_CHUNKS:
        for expired_id, count in await repository.expired_live_destinations(
            session, now, excluding=destination.id
        ):
            await repository.deactivate_destination_documents(session, expired_id)
            deactivated += 1
            others -= count
            if others + needed <= live_guides.RAG_MAX_ACTIVE_CHUNKS:
                break
    if guides and others + needed > live_guides.RAG_MAX_ACTIVE_CHUNKS:
        logger.warning(
            "live index %s: corpus cap reached, places stored without guides", destination.id
        )
        guides = []

    for document, source_id in places:
        await repository.save_document(session, destination.id, document, source_id)
    sources: dict[str, UUID] = {}
    for document, guide in guides:
        if guide.source_name not in sources:
            sources[guide.source_name] = await places_service.ensure_data_source(
                session,
                guide.source_name,
                guide.source_type,
                guide.licence,
                live_guides.SOURCE_URLS[guide.source_name],
                retrieved_on,
                live_guides.attribution_text(guide.source_name),
            )
        await repository.save_document(
            session, destination.id, document, sources[guide.source_name]
        )
    keys = {doc.doc_key for doc, _ in places} | {doc.doc_key for doc, _ in guides}
    await repository.deactivate_missing(session, destination.id, keys)
    return LiveIndexReport(
        place_documents=len(places),
        guide_documents=len(guides),
        chunks=place_chunks + live_guides.chunk_count(doc for doc, _ in guides),
        dropped_paragraphs=built.dropped_paragraphs,
        skipped_sections=built.skipped_sections,
        guides_capped=len(built.guides) - len(guides),
        deactivated_destinations=deactivated,
    )


async def embed_destinations(
    destination_ids: Sequence[UUID],
    *,
    provider: ModelProvider | None = None,
    sessions: Sessions = transaction,
    missing_only: bool = False,
    budget_s: float = RAG_EMBED_BUDGET_S,
) -> IndexReport:
    """Embed the destinations' active chunks that have no vector from the active model.

    ``missing_only`` leaves chunks that hold another model's vector as they are, so a later run
    (the import CLI on a completed city) only fills what an outage left out.
    A provider failure stops it with ``provider_failed`` set and the chunks left without vectors,
    so generation uses ``lexical_fallback`` (IMD-112); ``embedded`` counts what was stored.
    """
    report = IndexReport()
    try:
        await _embed(
            provider or get_provider(),
            sessions,
            destination_ids,
            report,
            missing_only=missing_only,
            budget_s=budget_s,
        )
    except ProviderError as exc:
        report.provider_failed = True
        if report.paused_until is None:
            logger.warning(
                "embeddings incomplete (%s): embedded=%d queued=%d",
                exc.failure_reason,
                report.embedded,
                report.queued,
            )
    else:
        if report.queued and report.paused_until is None:
            logger.warning(
                "embeddings incomplete (budget): embedded=%d queued=%d",
                report.embedded,
                report.queued,
            )
    return report


async def embed_queued(
    *, provider: ModelProvider | None = None, sessions: Sessions = transaction
) -> IndexReport:
    """The re-embed step (D3): fill the active chunks of any destination that have no vector.

    ``missing_only``, so a model change is left to ``make rag-index``. One budgeted run; the
    scheduler calls it again until nothing is queued. Quota and exhausted repeated-429 retries
    pause calls until Retry-After or the next UTC midnight, logging only when the pause starts.
    Never raises for a provider failure.
    """
    active = provider or get_provider()
    if pause := _embedding_pause(active):
        return IndexReport(queued=pause.queued, provider_failed=True, paused_until=pause.until)
    async with sessions() as session:
        destination_ids = await repository.destinations_with_unembedded_chunks(session)
    if not destination_ids:
        return IndexReport()
    return await embed_destinations(
        destination_ids, provider=active, sessions=sessions, missing_only=True
    )


async def index(
    destination_slug: str | None = None,
    check_only: bool = False,
    strict: bool = False,
    *,
    provider: ModelProvider | None = None,
    sessions: Sessions = transaction,
    root: Path | None = None,
    today: date | None = None,
) -> IndexReport:
    """One curated destination or all active curated ones (the release task, A2 §6.5): live
    destinations are indexed by their import job (``index_live_destination``) and never here.
    With gate errors under ``strict``, nothing is written."""
    report = IndexReport(strict=strict)
    root = root or data_root()
    today = today or date.today()
    terms: dict[str, tuple[str, str | None]] = {}
    async with sessions() as session:
        destinations = await places_service.list_destinations(session)
        if destination_slug is not None:
            destinations = [d for d in destinations if d.slug == destination_slug]
            if not destinations:
                raise UnknownDestinationError(destination_slug)
        loaded = [
            await _load(session, destination, root, report, terms, today=today, strict=strict)
            for destination in destinations
        ]
    report.documents = sum(len(item.keys()) for item in loaded)
    report.chunks = sum(
        len(doc.chunks) for item in loaded for doc, _ in (*item.places, *item.guides)
    )
    if check_only or report.exit_code == EXIT_GATE:
        return report

    for item in loaded:
        async with sessions() as session:
            await _write(session, item)

    destination_ids = [item.destination.id for item in loaded]
    try:
        await _embed(provider or get_provider(), sessions, destination_ids, report)
    except ProviderError:
        report.provider_failed = True
    async with sessions() as session:
        report.inactive = await repository.count_inactive_documents(session, destination_ids)
    return report


async def retrieve(
    ctx: RetrievalContext,
    *,
    provider: ModelProvider | None = None,
    sessions: Sessions = transaction,
) -> RetrievalResult:
    """Place similarities, each place's best chunk and the guide passages of one generation.

    ``app.rag`` must not import the ranking, so the generation module picks the place passages
    after ranking (A1 §8.2). Runs outside any transaction: the embedding is a provider call.
    """
    started = time.perf_counter()
    active = provider or get_provider()

    def elapsed_ms() -> int:
        return round((time.perf_counter() - started) * 1000)

    def fallback(kind: str) -> RetrievalResult:
        logger.warning("retrieval fell back to lexical ranking: %s", kind)
        return RetrievalResult(
            "lexical_fallback", active.embedding_model_id or None, {}, {}, [], elapsed_ms()
        )

    try:
        # A partly embedded corpus would rank the embedded half above the rest (D3, IMD-112).
        async with sessions() as session:
            partial = await repository.has_unembedded_chunks(
                session, ctx.destination_id, active.embedding_model_id
            )
        if partial:
            return fallback("partial_index")
        embedded = await active.embed_texts([ctx.query_text], "query")
        query_vector = embedded.vectors[0]
        async with sessions() as session:
            places = await repository.best_place_chunks(
                session, ctx.destination_id, embedded.model_id, query_vector, ctx.place_ids
            )
            guides = await repository.top_guide_chunks(
                session, ctx.destination_id, embedded.model_id, query_vector, RAG_GUIDE_CANDIDATES
            )
    except ProviderError as exc:
        return fallback(exc.failure_reason)
    except SQLAlchemyError as exc:
        return fallback(type(exc).__name__)
    if not places and not guides:
        return fallback("no_index")
    best = {chunk.place_id: chunk for chunk in places if chunk.place_id is not None}
    return RetrievalResult(
        "vector",
        embedded.model_id,
        {place_id: chunk.similarity for place_id, chunk in best.items()},
        best,
        mmr.select(guides),
        elapsed_ms(),
    )


async def resolve_sources(session: AsyncSession, chunk_ids: Sequence[UUID]) -> dict[UUID, Any]:
    """The SourceRef fields of each chunk that still exists, by chunk ID, in one query (A1 §7.1)."""
    if not chunk_ids:
        return {}
    rows = await repository.source_rows(session, set(chunk_ids))
    return {row.chunk_id: _page_attribution(row) for row in rows}


def _page_attribution(row: Row[Any]) -> Any:
    """A live guide shares its source row with curated guides (RUN-121), so its citation carries
    its own page's A2 §9.3 text, from the document title as in API-79. Others are unchanged."""
    if (
        row.data_tier != "live"
        or row.kind != "guide"
        or row.source_name not in live_guides.SOURCE_URLS
    ):
        return row
    page = live_guides.page_title(row.source_name, row.title)
    text = live_guides.attribution_text(row.source_name, page or None)
    return SimpleNamespace(**{**row._asdict(), "attribution_text": text})


async def document_keys(session: AsyncSession, document_ids: Sequence[UUID]) -> dict[UUID, str]:
    """``doc_key`` by document ID, so the retrieval evaluation can score guide passages (IMP-318)."""
    return await repository.document_keys(session, set(document_ids))


async def live_see_do_text(session: AsyncSession, destination_id: UUID) -> str:
    """The stored Wikivoyage "See" and "Do" text of a live destination, for IMD-229 notability.
    Stored data only: no network call."""
    texts = await repository.guide_section_texts(
        session,
        destination_id,
        title_prefix=f"{live_guides.SOURCE_NAMES['wikivoyage']}: ",
        headings=("See", "Do"),
    )
    return "\n\n".join(texts)
