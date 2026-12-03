"""Yaanmitra intercity fares (app/livedata/providers/yaanmitra.py). No request leaves the process.

The route body is a trimmed recording of a real answer (Ahmedabad to Jaipur, 2 passengers).
"""

import asyncio
import json
from datetime import date
from pathlib import Path
from typing import Any

import httpx
import pytest

from app.livedata.providers.base import (
    LiveDataRateLimited,
    LiveDataTimeout,
    LiveDataUnavailable,
)
from app.livedata.providers.yaanmitra import (
    BASE_URL,
    MAX_BODY_BYTES,
    YaanmitraFares,
    parse_option,
)

ROUTE = json.loads(
    (
        Path(__file__).parents[2]
        / "fixtures"
        / "livedata"
        / "yaanmitra_route_ahmedabad_jaipur.json"
    ).read_text(encoding="utf-8")
)
PLACES = {
    "query": "ahmedabad",
    "places": [{"id": "ahmedabad", "name": "Ahmedabad", "state": "Gujarat", "hasAirport": True}],
}
DAY = date(2026, 12, 4)


class Api:
    """Answers from a queue of (status, body) pairs, or a function; notes every request."""

    def __init__(self, *answers: Any) -> None:
        self.answers = list(answers)
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        answer = self.answers.pop(0) if len(self.answers) > 1 else self.answers[0]
        if isinstance(answer, Exception):
            raise answer
        status, body, *headers = answer
        if isinstance(body, bytes):
            return httpx.Response(status, content=body, headers=headers[0] if headers else None)
        return httpx.Response(status, json=body, headers=headers[0] if headers else None)


class Clock:
    def __init__(self) -> None:
        self.now = 1000.0
        self.slept: list[float] = []

    def __call__(self) -> float:
        return self.now

    async def sleep(self, seconds: float) -> None:
        self.slept.append(seconds)


def client(api: Api, clock: Clock | None = None) -> YaanmitraFares:
    clock = clock or Clock()
    return YaanmitraFares(5, sleep=clock.sleep, clock=clock, transport=httpx.MockTransport(api))


def route(api: Api, fares: YaanmitraFares | None = None) -> Any:
    return asyncio.run((fares or client(api)).route("ahmedabad", "jaipur", DAY, 2))


def test_place_search_resolves_the_first_place_and_sends_the_query_encoded() -> None:
    api = Api((200, PLACES))
    place = asyncio.run(client(api).find_place("  Ahmedabad &  x "))
    assert place is not None
    assert (place.id, place.name, place.state) == (
        "ahmedabad",
        "Ahmedabad",
        "Gujarat",
    )
    request = api.requests[0]
    assert str(request.url).startswith(f"{BASE_URL}/places?q=Ahmedabad+%26+x")
    assert "authorization" not in request.headers  # no key, no token


def test_an_unknown_place_or_empty_list_is_none() -> None:
    assert asyncio.run(client(Api((200, {"query": "x", "places": []}))).find_place("zz")) is None
    assert asyncio.run(client(Api((200, PLACES))).find_place("   ")) is None


def test_transport_search_normalises_every_mode_and_keeps_the_fare_label() -> None:
    api = Api((200, ROUTE))
    found = route(api)
    assert (
        str(api.requests[0].url)
        == f"{BASE_URL}/routes/ahmedabad/jaipur?date=2026-12-04&passengers=2"
    )
    assert (found.origin.id, found.destination.id, found.passengers) == ("ahmedabad", "jaipur", 2)
    assert found.data == "snapshot"
    assert found.read_at.tzinfo is not None
    assert [m.mode for m in found.modes] == ["flight", "train", "bus"]
    train = found.modes[1].options[0]
    assert (train.fare, train.price, train.price_per) == ("listed", 740, "person")
    flight = found.modes[0].options[0]
    assert flight.fare == "estimated"  # never shown or stored as a confirmed price
    assert flight.source_name
    assert flight.booking_url
    assert flight.booking_url.startswith("https://")


def test_an_option_missing_its_price_or_label_is_dropped_never_filled_in() -> None:
    raw = ROUTE["modes"][1]["options"][0]
    assert parse_option(raw) is not None
    for missing in ("price", "fare", "durationMin", "depart"):
        assert parse_option({k: v for k, v in raw.items() if k != missing}) is None
    assert parse_option({**raw, "fare": "confirmed"}) is None
    assert parse_option({**raw, "price": -5}) is None
    assert (
        parse_option(
            {**raw, "bookingLinks": [{"label": "x", "url": "http://x.example"}]}
        ).booking_url
        is None
    )  # type: ignore[union-attr]


def test_a_route_with_no_options_is_empty_not_an_error() -> None:
    found = route(Api((200, {**ROUTE, "modes": []})))
    assert found.modes == []


def test_http_404_is_no_route() -> None:
    assert route(Api((404, {"error": "No route", "code": "unknown_place"}))) is None


@pytest.mark.parametrize("status", [400, 500])
def test_http_400_and_500_are_unavailable_and_not_retried(status: int) -> None:
    api = Api((status, {"error": "secret detail", "code": "x"}))
    with pytest.raises(LiveDataUnavailable) as caught:
        route(api)
    assert str(caught.value) == f"yaanmitra HTTP {status}"  # the body never reaches a message
    assert len(api.requests) == 1


@pytest.mark.parametrize("status", [429, 503])
def test_rate_limit_and_busy_are_not_retried_and_defer_later_calls(status: int) -> None:
    api = Api((status, {"error": "slow down", "code": "rate_limited"}, {"Retry-After": "30"}))
    fares = client(api)
    with pytest.raises(LiveDataRateLimited) as caught:
        route(api, fares)
    assert caught.value.retry_after_s == 30
    assert len(api.requests) == 1
    with pytest.raises(LiveDataRateLimited):  # the cooldown refuses without a request
        route(api, fares)
    assert len(api.requests) == 1


def test_502_is_retried_with_backoff_then_succeeds() -> None:
    clock = Clock()
    api = Api((502, {}), (504, {}), (200, ROUTE))
    found = route(api, client(api, clock))
    assert found is not None
    assert len(api.requests) == 3
    # backoff 1 s, the 2 s spacing, backoff 2 s, the spacing again
    assert clock.slept == [1.0, 2.0, 2.0, 2.0]


def test_a_timeout_is_retried_twice_then_raised() -> None:
    api = Api(httpx.ReadTimeout("slow"))
    with pytest.raises(LiveDataTimeout):
        route(api)
    assert len(api.requests) == 3


def test_a_network_failure_is_unavailable_after_retries() -> None:
    api = Api(httpx.ConnectError("down"))
    with pytest.raises(LiveDataUnavailable, match="unreachable"):
        route(api)
    assert len(api.requests) == 3


def test_invalid_json_and_a_malformed_route_are_unavailable() -> None:
    with pytest.raises(LiveDataUnavailable, match="malformed response"):
        route(Api((200, b"<html>")))
    with pytest.raises(LiveDataUnavailable, match="malformed route"):
        route(Api((200, {**ROUTE, "data": "guess"})))
    with pytest.raises(LiveDataUnavailable, match="malformed places"):
        asyncio.run(client(Api((200, {"places": "x"}))).find_place("x"))


def test_a_body_over_the_size_limit_is_refused() -> None:
    with pytest.raises(LiveDataUnavailable, match="too large"):
        route(Api((200, b" " * (MAX_BODY_BYTES + 1))))


def test_cache_hit_within_the_ttl_and_miss_after_it() -> None:
    clock = Clock()
    api = Api((200, ROUTE))
    fares = client(api, clock)
    route(api, fares)
    route(api, fares)
    assert len(api.requests) == 1
    clock.now += 15 * 60
    route(api, fares)
    assert len(api.requests) == 2


def test_a_failure_is_never_cached() -> None:
    api = Api((500, {}), (200, ROUTE))
    fares = client(api)
    with pytest.raises(LiveDataUnavailable):
        route(api, fares)
    assert route(api, fares) is not None
    assert len(api.requests) == 2


def test_identical_questions_at_the_same_time_share_one_request() -> None:
    api = Api((200, ROUTE))
    fares = client(api)

    async def both() -> list[Any]:
        return await asyncio.gather(*(fares.route("ahmedabad", "jaipur", DAY, 2) for _ in range(5)))

    results = asyncio.run(both())
    assert len(api.requests) == 1
    assert all(r is results[0] for r in results)


@pytest.mark.parametrize(
    ("origin", "destination", "passengers"),
    [
        ("../admin", "jaipur", 2),
        ("ahmedabad", "https://evil.example", 2),
        ("a", "b", 0),
        ("a", "b", 10),
    ],
)
def test_invalid_places_and_passenger_counts_are_refused_before_any_request(
    origin: str, destination: str, passengers: int
) -> None:
    api = Api((200, ROUTE))
    with pytest.raises(ValueError, match=r"invalid place id|passengers"):
        asyncio.run(client(api).route(origin, destination, DAY, passengers))
    assert api.requests == []


@pytest.mark.live
def test_live_place_and_route() -> None:
    """One real call to the public API; run with ``pytest -m live``, never in CI."""
    fares = YaanmitraFares(70)
    place = asyncio.run(fares.find_place("Ahmedabad"))
    assert place is not None
    assert place.id == "ahmedabad"
    found = asyncio.run(fares.route("ahmedabad", "jaipur", DAY, 1))
    assert found is not None
    assert found.modes
