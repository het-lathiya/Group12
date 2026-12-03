"""Intercity fares on the costs page (RUN-146): search, choose, clear, and the budget line.

Yaanmitra is replaced by ``StubFares``, which answers from the recorded Ahmedabad to Jaipur route;
no request leaves the process.
"""

import json
from dataclasses import replace
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import httpx
import pytest
import pytest_asyncio
from fastapi import FastAPI
from fixtures.auth import AuthUser
from fixtures.db import insert_auth_user
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Destination
from app.livedata.factory import get_fare_finder
from app.livedata.providers.base import LiveDataRateLimited, LiveDataUnavailable
from app.livedata.providers.yaanmitra import FareRoute, YaanPlace, parse_route
from app.places import seed

SAMPLETON = Path(__file__).resolve().parents[4] / "data" / "fixtures" / "sampleton"
ROUTE = json.loads(
    (
        Path(__file__).parents[1]
        / "fixtures"
        / "livedata"
        / "yaanmitra_route_ahmedabad_jaipur.json"
    ).read_text(encoding="utf-8")
)
TRIP_START = "2099-12-04"


class StubFares:
    """find_place resolves Ahmedabad and the trip's destination; route answers the recording."""

    def __init__(
        self, error: Exception | None = None, route: FareRoute | str | None = "ok"
    ) -> None:
        self.error = error
        self.answer = route
        self.asked: list[tuple[str, str, date, int]] = []

    async def find_place(self, query: str) -> YaanPlace | None:
        if self.error:
            raise self.error
        if query.casefold() in ("ahmedabad", "adi"):
            return YaanPlace("ahmedabad", "Ahmedabad", "Gujarat")
        if query == "Sampleton (sample)":
            return YaanPlace("jaipur", "Jaipur", "Rajasthan")
        return None

    async def route(self, origin: str, destination: str, day: date, passengers: int) -> Any:
        self.asked.append((origin, destination, day, passengers))
        if self.answer != "ok":
            return self.answer
        return replace(parse_route(ROUTE, datetime.now(UTC)), date=day, passengers=passengers)


async def set_currency(session: AsyncSession, currency: str) -> None:
    await session.execute(
        update(Destination).where(Destination.slug == "sampleton").values(currency=currency)
    )


@pytest_asyncio.fixture
async def sampleton(db_session: AsyncSession) -> Destination:
    """The SAMPLE destination, priced in INR here so a fare can be counted."""
    await seed.load_fixture(db_session, seed.read_fixture(SAMPLETON))
    await set_currency(db_session, "INR")
    destination = await db_session.scalar(
        select(Destination).where(Destination.slug == "sampleton")
    )
    assert destination is not None
    return destination


@pytest.fixture
def fares(api_app: FastAPI) -> StubFares:
    stub = StubFares()
    api_app.dependency_overrides[get_fare_finder] = lambda: stub
    return stub


async def create_trip(
    client: httpx.AsyncClient, user: AuthUser, destination: Destination, currency: str = "INR"
) -> str:
    body: dict[str, Any] = {
        "title": "Jaipur in winter",
        "destination_id": str(destination.id),
        "start_date": TRIP_START,
        "end_date": "2099-12-06",
        "adults": 2,
        "children": 0,
        "budget": {"amount": "60000.00", "currency": currency},
    }
    created = await client.post("/api/v1/trips", json=body, headers=user.headers)
    assert created.status_code == 201, created.text
    trip_id: str = created.json()["id"]
    return trip_id


def url(trip_id: str, path: str = "transport") -> str:
    return f"/api/v1/trips/{trip_id}/{path}"


@pytest.mark.asyncio
async def test_search_lists_every_mode_with_labels_freshness_and_attribution(
    api_client: httpx.AsyncClient, auth_user: AuthUser, sampleton: Destination, fares: StubFares
) -> None:
    trip_id = await create_trip(api_client, auth_user, sampleton)
    answer = await api_client.get(
        url(trip_id), params={"origin": "Ahmedabad"}, headers=auth_user.headers
    )
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert fares.asked == [("ahmedabad", "jaipur", date(2099, 12, 4), 2)]  # first day, 2 people
    assert (body["origin"]["id"], body["destination"]["id"]) == ("ahmedabad", "jaipur")
    assert body["data"] == "snapshot"
    assert body["read_at"]
    assert body["retrieved_at"]
    assert body["currency"] == "INR"
    assert "Yaanmitra" in body["attribution"]
    assert body["chosen"] is None
    modes = {m["mode"]: m for m in body["modes"]}
    assert set(modes) == {"flight", "train", "bus"}
    train = modes["train"]["options"][0]
    assert train["option_id"] == "train:0"
    assert (train["fare"], train["price"]) == ("listed", "740.00")
    assert modes["flight"]["options"][0]["fare"] == "estimated"


@pytest.mark.asyncio
async def test_choosing_a_fare_reads_it_from_the_source_and_adds_it_to_day_1(
    api_client: httpx.AsyncClient, auth_user: AuthUser, sampleton: Destination, fares: StubFares
) -> None:
    trip_id = await create_trip(api_client, auth_user, sampleton)
    before = (await api_client.get(url(trip_id, "costs"), headers=auth_user.headers)).json()
    chosen = await api_client.put(
        url(trip_id, "transport/choice"),
        json={"origin": "ADI", "date": TRIP_START, "option_id": "train:0"},
        headers=auth_user.headers,
    )
    assert chosen.status_code == 200, chosen.text
    costs = chosen.json()
    intercity = costs["settings"]["intercity"]
    assert (intercity["amount"], intercity["fare"], intercity["origin"]) == (
        "740.00",
        "listed",
        "ahmedabad",
    )
    assert "one way" in intercity["summary"]
    assert "via Yaanmitra" in intercity["summary"]
    transport = next(c for c in costs["by_category"] if c["category"] == "transport")
    assert (transport["max"], transport["label"]) == ("740.00", "estimate")
    added = float(costs["by_day"][0]["max"]) - float(before["by_day"][0]["max"])
    assert added == 740
    assert costs["by_day"][1]["max"] == before["by_day"][1]["max"]

    search = await api_client.get(
        url(trip_id), params={"origin": "Ahmedabad"}, headers=auth_user.headers
    )
    assert search.json()["chosen"]["amount"] == "740.00"

    cleared = await api_client.delete(url(trip_id, "transport/choice"), headers=auth_user.headers)
    assert cleared.status_code == 200
    assert cleared.json()["settings"]["intercity"] is None
    assert cleared.json()["planning_total"] == before["planning_total"]


@pytest.mark.asyncio
async def test_a_fare_is_never_added_to_a_budget_in_another_currency(
    api_client: httpx.AsyncClient,
    db_session: AsyncSession,
    auth_user: AuthUser,
    sampleton: Destination,
    fares: StubFares,
) -> None:
    await set_currency(db_session, "GBP")
    trip_id = await create_trip(api_client, auth_user, sampleton, currency="GBP")
    chosen = await api_client.put(
        url(trip_id, "transport/choice"),
        json={"origin": "Ahmedabad", "date": TRIP_START, "option_id": "bus:1"},
        headers=auth_user.headers,
    )
    assert chosen.status_code == 200, chosen.text
    transport = next(c for c in chosen.json()["by_category"] if c["category"] == "transport")
    assert transport["label"] == "unavailable"  # stored, shown, but not converted or added


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("params", "field"),
    [
        ({"origin": "Atlantis"}, "origin"),
        ({"origin": "Ahmedabad", "date": "2020-01-01"}, "date"),
        ({"origin": "Ahmedabad", "date": "not-a-date"}, None),
        ({"origin": "A"}, None),
    ],
)
async def test_an_unknown_city_or_a_bad_or_past_date_is_refused(
    api_client: httpx.AsyncClient,
    auth_user: AuthUser,
    sampleton: Destination,
    fares: StubFares,
    params: dict[str, str],
    field: str | None,
) -> None:
    trip_id = await create_trip(api_client, auth_user, sampleton)
    answer = await api_client.get(url(trip_id), params=params, headers=auth_user.headers)
    assert answer.status_code == 422, answer.text
    if field:
        assert answer.json()["error"]["details"][0]["field"] == field
    assert fares.asked == []


@pytest.mark.asyncio
async def test_a_fare_no_longer_listed_is_refused(
    api_client: httpx.AsyncClient, auth_user: AuthUser, sampleton: Destination, fares: StubFares
) -> None:
    trip_id = await create_trip(api_client, auth_user, sampleton)
    for option_id in ("train:9", "cab:0"):
        answer = await api_client.put(
            url(trip_id, "transport/choice"),
            json={"origin": "Ahmedabad", "date": TRIP_START, "option_id": option_id},
            headers=auth_user.headers,
        )
        assert answer.status_code == 422
        assert answer.json()["error"]["details"][0]["field"] == "option_id"


@pytest.mark.asyncio
async def test_no_route_is_an_empty_answer(
    api_client: httpx.AsyncClient, api_app: FastAPI, auth_user: AuthUser, sampleton: Destination
) -> None:
    api_app.dependency_overrides[get_fare_finder] = lambda: StubFares(route=None)
    trip_id = await create_trip(api_client, auth_user, sampleton)
    answer = await api_client.get(
        url(trip_id), params={"origin": "Ahmedabad"}, headers=auth_user.headers
    )
    assert answer.status_code == 200
    assert (answer.json()["data"], answer.json()["modes"]) == ("none", [])


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("error", "retry_after"),
    [
        (LiveDataRateLimited("yaanmitra HTTP 429", retry_after_s=30), "30"),
        (LiveDataUnavailable("yaanmitra HTTP 500 secret detail"), None),
    ],
)
async def test_yaanmitra_down_is_a_503_without_its_detail_and_costs_still_work(
    api_client: httpx.AsyncClient,
    api_app: FastAPI,
    auth_user: AuthUser,
    sampleton: Destination,
    error: Exception,
    retry_after: str | None,
) -> None:
    api_app.dependency_overrides[get_fare_finder] = lambda: StubFares(error=error)
    trip_id = await create_trip(api_client, auth_user, sampleton)
    answer = await api_client.get(
        url(trip_id), params={"origin": "Ahmedabad"}, headers=auth_user.headers
    )
    assert answer.status_code == 503
    assert answer.headers.get("Retry-After") == retry_after
    assert "yaanmitra" not in answer.text.lower()
    costs = await api_client.get(url(trip_id, "costs"), headers=auth_user.headers)
    assert costs.status_code == 200


@pytest.mark.asyncio
async def test_another_users_trip_is_not_found(
    api_client: httpx.AsyncClient,
    db_session: AsyncSession,
    auth_user: AuthUser,
    sampleton: Destination,
    fares: StubFares,
) -> None:
    trip_id = await create_trip(api_client, auth_user, sampleton)
    other = AuthUser(user_id=await insert_auth_user(db_session), email="other@example.test")
    search = await api_client.get(
        url(trip_id), params={"origin": "Ahmedabad"}, headers=other.headers
    )
    choose = await api_client.put(
        url(trip_id, "transport/choice"),
        json={"origin": "Ahmedabad", "date": TRIP_START, "option_id": "train:0"},
        headers=other.headers,
    )
    clear = await api_client.delete(url(trip_id, "transport/choice"), headers=other.headers)
    assert (search.status_code, choose.status_code, clear.status_code) == (404, 404, 404)
    assert fares.asked == []
