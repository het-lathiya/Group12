"""Place photos from Wikimedia Commons (IMD-230): the live-import step and the backfill CLI.

    python -m app.places.photos --destination <slug or id> [--force]

The 60 most notable active places of a destination that have an OSM wikidata or wikipedia link
(``repository.photo_candidates``) are looked up through the ``PhotoProvider``: the Wikipedia page
image, else the Wikidata P18 image, resolved on Commons, kept only with an allowed licence
(``app.livedata.providers.wiki``). Places are never re-imported and nothing is guessed by name:
a place without a stored link gets no photo (curated places have no links today).

The step has its own 30 s budget; a timeout or provider error is logged and never fails an
import. ``--force`` looks up places that already have a photo too. The CLI does not fetch OSM
links for places imported before migration 0010; a forced live re-import stores them
(``python -m app.places.live_import --osm-ref ... --force``). Logs carry counts only.

With GEOAPIFY_API_KEY set, the CLI first looks up links for places that have none (curated places
among them) through ``GeoapifyLinks``: a feature with the same name near the place's coordinates;
a different name is refused. ``--no-links`` skips that step.

Exit codes: 0 done (even with no photo found); 1 unknown destination or a configuration error;
2 bad arguments.
"""

import argparse
import asyncio
import logging
import sys
from collections.abc import Callable, Sequence
from contextlib import AbstractAsyncContextManager
from dataclasses import dataclass
from typing import TYPE_CHECKING, Final
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import ConfigError, get_settings
from app.db.models import Destination as DestinationRow
from app.db.session import get_engine, transaction
from app.livedata.factory import get_link_finder, get_providers
from app.livedata.providers.base import LiveDataError, PhotoProvider
from app.places import repository

if TYPE_CHECKING:
    from app.livedata.providers.geoapify import GeoapifyLinks

logger = logging.getLogger(__name__)

Sessions = Callable[[], AbstractAsyncContextManager[AsyncSession]]

PHOTO_LIMIT: Final = 60
LINK_LIMIT: Final = 300  # places looked up per run: two Geoapify credits each of 3,000 a day
GENERATION_STEP_BUDGET_S: Final = 90.0

# shortcut: remembered per process, so a place with no match is looked up again after a restart
# (two Geoapify credits); store a "looked up" date on the place if the daily credits run short.
_looked_up: set[UUID] = set()
_tasks: "set[asyncio.Task[PhotoCounts | None]]" = set()  # strong references while running
PHOTO_BUDGET_S: Final = 30.0


@dataclass(frozen=True)
class PhotoCounts:
    candidates: int
    found: int
    kept: int
    dropped: int
    failed: str | None = None  # the provider error or "timeout"; None when the step finished


async def attach_photos(
    destination_id: UUID,
    provider: PhotoProvider,
    *,
    sessions: Sessions = transaction,
    force: bool = False,
    budget_s: float | None = None,
    place_ids: Sequence[UUID] | None = None,
) -> PhotoCounts:
    """Look up and store photos for the destination's most notable linked places (only those in
    ``place_ids`` when it is given)."""
    async with sessions() as session:
        places = await repository.photo_candidates(
            session, destination_id, limit=PHOTO_LIMIT, missing_only=not force, place_ids=place_ids
        )
        refs = [(p.id, p.osm_wikipedia, p.osm_wikidata) for p in places]
    if not refs:
        return PhotoCounts(0, 0, 0, 0)
    wikipedia = [link for _, link, _ in refs if link]
    # A linked Wikipedia page falls back to its own Wikidata item, so only unlinked items go here.
    wikidata = [qid for _, link, qid in refs if qid and not link]
    try:
        async with asyncio.timeout(PHOTO_BUDGET_S if budget_s is None else budget_s):
            result = await provider.fetch(wikipedia, wikidata)
    except (TimeoutError, LiveDataError) as exc:
        reason = "timeout" if isinstance(exc, TimeoutError) else str(exc)
        logger.warning("place photos %s skipped: %s", destination_id, reason)
        return PhotoCounts(len(refs), 0, 0, 0, failed=reason)
    images = {
        place_id: image
        for place_id, link, qid in refs
        if (image := result.images.get(link or "") or result.images.get(qid or ""))
    }
    async with sessions() as session:
        await repository.set_place_images(session, images)
    logger.info(
        "place photos %s candidates=%d found=%d kept=%d dropped=%d",
        destination_id,
        len(refs),
        result.found,
        len(images),
        result.dropped,
    )
    return PhotoCounts(len(refs), result.found, len(images), result.dropped)


async def link_places(
    destination_id: UUID,
    finder: "GeoapifyLinks",
    *,
    sessions: Sessions = transaction,
    place_ids: Sequence[UUID] | None = None,
) -> int:
    """Find and store Wikidata/Wikipedia links for the destination's unlinked places."""
    async with sessions() as session:
        places = await repository.unlinked_places(
            session, destination_id, limit=LINK_LIMIT, place_ids=place_ids
        )
        refs = [(p.id, p.name, float(p.lat), float(p.lon)) for p in places]
    if not refs:
        return 0
    found = await finder.find([(name, lat, lon) for _, name, lat, lon in refs])
    async with sessions() as session:
        stored = await repository.set_place_links(
            session, {refs[i][0]: link for i, link in found.items()}
        )
    logger.info("place links %s looked_up=%d linked=%d", destination_id, len(refs), stored)
    return stored


async def photos_for_places(
    destination_id: UUID,
    place_ids: Sequence[UUID],
    provider: PhotoProvider,
    finder: "GeoapifyLinks | None",
    *,
    sessions: Sessions = transaction,
) -> PhotoCounts | None:
    """The generation's photo step: link, then photograph, the given places that have no photo.

    Each place is looked up once per process; a Geoapify error or the step's time budget ends the
    step with a log line and never touches the generation. Returns None when nothing was new.
    """
    todo = [place_id for place_id in place_ids if place_id not in _looked_up]
    if not todo:
        return None
    _looked_up.update(todo)
    try:
        async with asyncio.timeout(GENERATION_STEP_BUDGET_S):
            if finder is not None:
                await link_places(destination_id, finder, sessions=sessions, place_ids=todo)
            return await attach_photos(destination_id, provider, sessions=sessions, place_ids=todo)
    except (TimeoutError, LiveDataError) as exc:
        reason = "timeout" if isinstance(exc, TimeoutError) else str(exc)
        logger.warning("generation photos %s skipped: %s", destination_id, reason)
        return None


def start_photos_for_places(destination_id: UUID, place_ids: Sequence[UUID]) -> None:
    """Run ``photos_for_places`` in the background when the real photo provider is configured.

    Only with LIVE_DATA_PROVIDER=LIVE (staging, production): the fakes' SAMPLE photos must never be
    stored on real places. The generation does not wait for it.
    """
    settings = get_settings()
    if settings.live_data_provider != "LIVE":
        return
    provider = get_providers().photos
    if provider is None:
        return
    task = asyncio.create_task(
        photos_for_places(destination_id, place_ids, provider, get_link_finder(settings))
    )
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)


async def _destination_id(target: str) -> UUID | None:
    try:
        return UUID(target)
    except ValueError:
        pass
    async with transaction() as session:
        return await session.scalar(select(DestinationRow.id).where(DestinationRow.slug == target))


async def _main(args: argparse.Namespace) -> int:
    # Imported here: live_import -> live_jobs -> photos, so a top-level import would be a cycle.
    from app.places.live_import import check_start

    try:
        for warning in check_start(get_settings()):
            print(f"warning: {warning}", file=sys.stderr)
        provider = get_providers().photos
    except ConfigError as exc:  # names variables, never values
        print(f"configuration error: {exc}", file=sys.stderr)
        return 1
    try:
        destination_id = await _destination_id(args.destination)
        if destination_id is None:
            print("unknown destination", file=sys.stderr)
            return 1
        if provider is None:  # every factory build has one; kept for the type checker
            print("no photo provider configured", file=sys.stderr)
            return 1
        finder = None if args.no_links else get_link_finder()
        linked = 0
        if finder is not None:
            try:
                linked = await link_places(destination_id, finder)
            except LiveDataError as exc:  # the photo step still runs for places with links
                print(f"warning: place links skipped: {exc}", file=sys.stderr)
        counts = await attach_photos(destination_id, provider, force=args.force)
    finally:
        await get_engine().dispose()
    print(f"destination_id: {destination_id}")
    print(f"linked: {linked if finder is not None else '- (GEOAPIFY_API_KEY not set)'}")
    for name in ("candidates", "found", "kept", "dropped"):
        print(f"{name}: {getattr(counts, name)}")
    print(f"failed: {counts.failed or '-'}")
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m app.places.photos",
        description="Store Wikimedia Commons photos for a destination's places (IMD-230).",
    )
    parser.add_argument("--destination", required=True, help="destination slug or id")
    parser.add_argument("--force", action="store_true", help="look up places with a photo too")
    parser.add_argument(
        "--no-links", action="store_true", help="skip the Geoapify link lookup for unlinked places"
    )
    return asyncio.run(_main(parser.parse_args(argv)))


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    sys.exit(main())
