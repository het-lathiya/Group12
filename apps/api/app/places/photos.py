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
from typing import Final
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import ConfigError, get_settings
from app.db.models import Destination as DestinationRow
from app.db.session import get_engine, transaction
from app.livedata.factory import get_providers
from app.livedata.providers.base import LiveDataError, PhotoProvider
from app.places import repository

logger = logging.getLogger(__name__)

Sessions = Callable[[], AbstractAsyncContextManager[AsyncSession]]

PHOTO_LIMIT: Final = 60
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
) -> PhotoCounts:
    """Look up and store photos for the destination's most notable linked places."""
    async with sessions() as session:
        places = await repository.photo_candidates(
            session, destination_id, limit=PHOTO_LIMIT, missing_only=not force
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
        counts = await attach_photos(destination_id, provider, force=args.force)
    finally:
        await get_engine().dispose()
    print(f"destination_id: {destination_id}")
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
    return asyncio.run(_main(parser.parse_args(argv)))


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    sys.exit(main())
