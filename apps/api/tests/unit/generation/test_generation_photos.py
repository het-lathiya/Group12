"""Every generation starts the photo step for its shortlist, which runs only with live providers."""

import asyncio
from types import SimpleNamespace
from typing import Any
from uuid import UUID

import pytest
from fixtures.ai import sample_request
from fixtures.pipeline import Journal, recorded_gemini

from app.core.config import Settings
from app.places import photos as place_photos


def test_a_generation_starts_the_photo_step_for_its_shortlist(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    request = sample_request()
    journal = Journal(monkeypatch, request)
    started: list[tuple[UUID, list[UUID]]] = []
    monkeypatch.setattr(
        place_photos, "start_photos_for_places", lambda d, ids: started.append((d, list(ids)))
    )

    journal.run(recorded_gemini("ok"))

    assert started == [(request.trip.destination_id, [p.place_id for p in request.shortlist])]
    assert journal.completed["outcome"] == "model"  # the plan never waits for photos


def started_tasks(monkeypatch: pytest.MonkeyPatch, provider: str) -> int:
    monkeypatch.setattr(place_photos, "get_settings", lambda: Settings(live_data_provider=provider))
    calls: list[Any] = []

    async def record(*args: Any, **kwargs: Any) -> None:
        calls.append(args)

    monkeypatch.setattr(place_photos, "photos_for_places", record)
    monkeypatch.setattr(place_photos, "get_providers", lambda: SimpleNamespace(photos=object()))

    async def go() -> None:
        place_photos.start_photos_for_places(sample_request().trip.destination_id, [])
        await asyncio.sleep(0)

    asyncio.run(go())
    return len(calls)


def test_fake_providers_never_store_photos_on_real_places(monkeypatch: pytest.MonkeyPatch) -> None:
    assert started_tasks(monkeypatch, "FAKE") == 0


def test_live_providers_start_the_step(monkeypatch: pytest.MonkeyPatch) -> None:
    assert started_tasks(monkeypatch, "LIVE") == 1
