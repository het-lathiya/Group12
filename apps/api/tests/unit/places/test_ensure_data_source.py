"""RUN-121: ``ensure_data_source`` gates on the licence only (A1 §5.1, A2 §6.5).

A source row is shared by name; each page's attribution lives on its document, so another
attribution text with the same licence reuses the row. Another licence is still refused.
No database: the repository read is stubbed.
"""

from datetime import date
from types import SimpleNamespace
from typing import Any
from uuid import uuid4

import pytest

from app.places import repository
from app.places import service as places_service

ROW_ID = uuid4()
CURATED = SimpleNamespace(
    id=ROW_ID,
    name="Wikivoyage",
    licence="CC BY-SA 4.0",
    attribution_text='Adapted from the Wikivoyage article "Ahmedabad", CC BY-SA 4.0',
)
LIVE_TEXT = (
    "Guide text from Wikivoyage, by its contributors, under CC BY-SA 4.0; "
    "excerpts, some sections left out"
)


@pytest.fixture(autouse=True)
def existing_row(monkeypatch: pytest.MonkeyPatch) -> None:
    async def by_name(session: Any, names: Any) -> list[SimpleNamespace]:
        return [CURATED]

    async def no_insert(*args: Any, **kwargs: Any) -> None:
        raise AssertionError("an existing source must not be inserted again")

    monkeypatch.setattr(repository, "data_sources_by_name", by_name)
    monkeypatch.setattr(repository, "insert_data_source", no_insert)


async def ensure(licence: str, attribution: str | None) -> Any:
    return await places_service.ensure_data_source(
        None,  # type: ignore[arg-type]  # the stubbed repository never touches the session
        "Wikivoyage",
        "other",
        licence,
        "https://en.wikivoyage.org/",
        date(2026, 11, 30),
        attribution,
    )


@pytest.mark.asyncio
async def test_same_licence_other_attribution_reuses_the_row() -> None:
    assert await ensure("CC BY-SA 4.0", LIVE_TEXT) == ROW_ID
    assert await ensure("CC BY-SA 4.0", None) == ROW_ID


@pytest.mark.asyncio
async def test_another_licence_still_raises() -> None:
    with pytest.raises(places_service.DataSourceConflictError):
        await ensure("CC BY 3.0", LIVE_TEXT)
