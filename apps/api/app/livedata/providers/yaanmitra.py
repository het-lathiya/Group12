"""Intercity fares (flights, trains, buses, cabs) from Yaanmitra's public API (yaanmitra.in).

No key: GET only, JSON. Yaanmitra reads each option from a travel site's public page and names
that site; ``fare`` is ``listed`` (as the site lists it for that date) or ``estimated``
(indicative). Neither is a quote. Limits: 30 requests a minute per client and 6 live searches a
minute; over a limit the answer is 429, or 503 when live searches are busy, with ``Retry-After``.

Calls are spaced 2 s apart (one throttle per process) and a ``Retry-After`` defers every later
call; a timeout, a connection error, 502 or 504 is retried twice with backoff, a 429 or 503 never.
Answers are kept per process (routes 15 minutes, places a day) and identical questions asked at
the same time share one request; a failure is never kept. Every request goes to the fixed base
URL, with validated path segments, and a body over 1 MB is refused.
"""

import asyncio
import json
import logging
import re
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from datetime import date, datetime
from functools import lru_cache
from typing import Any, Final, Literal, TypeVar
from urllib.parse import quote

import httpx

from app.livedata.providers.base import (
    LiveDataRateLimited,
    LiveDataTimeout,
    LiveDataUnavailable,
)
from app.livedata.throttle import Throttle, _Guard

logger = logging.getLogger(__name__)

BASE_URL: Final = "https://yaanmitra.in/api/public/v1"
ATTRIBUTION: Final = "Data via Yaanmitra (yaanmitra.in); fares from the named operators' pages."
SPACING_S: Final = 2.0  # 30 requests a minute
RETRIES: Final = 2
BACKOFF_S: Final = 1.0  # 1 s, then 2 s
MAX_BODY_BYTES: Final = 1_000_000
ROUTE_TTL_S: Final = 15 * 60  # Yaanmitra's own cache window for identical live questions
PLACE_TTL_S: Final = 24 * 60 * 60
MAX_PASSENGERS: Final = 9
PLACE_ID: Final = re.compile(r"^[a-z0-9][a-z0-9-]{0,79}$")
RETRIED_STATUS: Final = frozenset({502, 504})
MODES: Final = frozenset(
    {"flight", "train", "bus", "cab", "selfdrive", "bike", "rideshare", "mixed"}
)

Fare = Literal["listed", "estimated"]
T = TypeVar("T")


class _Transient(LiveDataUnavailable):
    """Unreachable, 502 or 504: worth another try."""


@dataclass(frozen=True)
class YaanPlace:
    id: str
    name: str
    state: str | None


@dataclass(frozen=True)
class FareOption:
    mode: str
    title: str
    operator: str | None
    subtitle: str | None
    depart: str
    arrive: str
    duration_min: int
    stops: int | None
    price: int  # INR, for all passengers (per-person modes) or one vehicle
    price_per: Literal["person", "vehicle"]
    fare: Fare
    price_note: str | None
    source_name: str | None
    source_url: str | None
    read_at: datetime | None
    booking_url: str | None


@dataclass(frozen=True)
class ModeOptions:
    mode: str
    count: int
    options: list[FareOption]


@dataclass(frozen=True)
class FareRoute:
    origin: YaanPlace
    destination: YaanPlace
    date: date
    passengers: int
    data: Literal["snapshot", "live"]
    read_at: datetime
    modes: list[ModeOptions]
    notes: list[str]
    fetched_at: datetime = field(compare=False)  # when this process received it


def _text(value: Any) -> str | None:
    return value.strip() if isinstance(value, str) and value.strip() else None


def _https(value: Any) -> str | None:
    """Only an https link is passed on; anything else is dropped, never shown."""
    text = _text(value)
    return text if text and text.startswith("https://") and len(text) <= 2000 else None


def _when(value: Any) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def _int(value: Any) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) and value >= 0 else None


def _place(raw: Any) -> YaanPlace | None:
    if not isinstance(raw, dict):
        return None
    place_id, name = _text(raw.get("id")), _text(raw.get("name"))
    if place_id is None or name is None or not PLACE_ID.match(place_id):
        return None
    return YaanPlace(place_id, name, _text(raw.get("state")))


def parse_option(raw: Any) -> FareOption | None:
    """One option, or None when a required field is missing or malformed (no field is invented)."""
    if not isinstance(raw, dict):
        return None
    mode, title = raw.get("mode"), _text(raw.get("title"))
    price, duration = _int(raw.get("price")), _int(raw.get("durationMin"))
    fare, per = raw.get("fare"), raw.get("pricePer")
    depart, arrive = _text(raw.get("depart")), _text(raw.get("arrive"))
    if (
        mode not in MODES
        or title is None
        or price is None
        or duration is None
        or fare not in ("listed", "estimated")
        or per not in ("person", "vehicle")
        or depart is None
        or arrive is None
    ):
        return None
    source = raw.get("source")
    source = source if isinstance(source, dict) else {}
    links = raw.get("bookingLinks")
    links = links if isinstance(links, list) else []
    booking = next(
        (url for link in links if isinstance(link, dict) and (url := _https(link.get("url")))),
        None,
    )
    return FareOption(
        mode=mode,
        title=title,
        operator=_text(raw.get("operator")),
        subtitle=_text(raw.get("subtitle")),
        depart=depart,
        arrive=arrive,
        duration_min=duration,
        stops=_int(raw.get("stops")),
        price=price,
        price_per=per,
        fare=fare,
        price_note=_text(raw.get("priceNote")),
        source_name=_text(source.get("name")),
        source_url=_https(source.get("url")),
        read_at=_when(raw.get("readAt")),
        booking_url=booking,
    )


def parse_route(body: Any, fetched_at: datetime) -> FareRoute:
    if not isinstance(body, dict):
        raise LiveDataUnavailable("yaanmitra malformed route")
    origin, destination = _place(body.get("from")), _place(body.get("to"))
    read_at = _when(body.get("readAt"))
    try:
        day = date.fromisoformat(str(body.get("date")))
    except ValueError:
        raise LiveDataUnavailable("yaanmitra malformed route") from None
    passengers = _int(body.get("passengers"))
    data = body.get("data")
    groups = body.get("modes")
    if (
        origin is None
        or destination is None
        or read_at is None
        or not passengers
        or data not in ("snapshot", "live")
        or not isinstance(groups, list)
    ):
        raise LiveDataUnavailable("yaanmitra malformed route")
    modes = []
    for group in groups:
        if not isinstance(group, dict) or not isinstance(group.get("options"), list):
            continue
        options = [o for o in map(parse_option, group["options"]) if o is not None]
        if options:
            count = _int(group.get("count")) or len(options)
            modes.append(ModeOptions(options[0].mode, count, options))
    notes = [n for n in map(_text, body.get("notes") or []) if n is not None][:10]
    return FareRoute(
        origin, destination, day, passengers, data, read_at, modes, notes, fetched_at=fetched_at
    )


class YaanmitraFares:
    def __init__(
        self,
        timeout_s: float,
        *,
        throttle: Throttle | None = None,
        sleep: Callable[[float], Awaitable[object]] = asyncio.sleep,
        clock: Callable[[], float] = time.monotonic,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._timeout_s = timeout_s
        self._guard = _Guard(throttle or Throttle(SPACING_S, clock=clock, sleep=sleep), None)
        self._sleep = sleep
        self._clock = clock
        self._transport = transport
        self._cache: dict[str, tuple[float, Any]] = {}
        self._inflight: dict[str, asyncio.Future[Any]] = {}

    async def _request(self, path: str, params: dict[str, Any]) -> Any:
        """One GET with its retries; the throttle spaces every attempt."""
        url = f"{BASE_URL}{path}"
        for attempt in range(RETRIES + 1):
            if attempt:
                await self._sleep(BACKOFF_S * 2 ** (attempt - 1))
            started = time.monotonic()
            try:
                return await self._guard.run(lambda: self._get(url, params))
            except (LiveDataTimeout, LiveDataUnavailable) as exc:
                logger.warning(
                    "yaanmitra %s failed attempt=%d error=%s ms=%d",
                    path.split("/")[1],
                    attempt + 1,
                    exc,
                    int((time.monotonic() - started) * 1000),
                )
                if not isinstance(exc, LiveDataTimeout | _Transient) or attempt == RETRIES:
                    raise
        raise AssertionError("unreachable")

    async def _get(self, url: str, params: dict[str, Any]) -> Any:
        try:
            async with (
                httpx.AsyncClient(timeout=self._timeout_s, transport=self._transport) as client,
                client.stream("GET", url, params=params) as response,
            ):
                if response.status_code in (429, 503):
                    wait = response.headers.get("Retry-After", "")
                    retry_after = float(wait) if wait.isdigit() else 60.0
                    raise LiveDataRateLimited(
                        f"yaanmitra HTTP {response.status_code}", retry_after_s=retry_after
                    )
                if response.status_code == 404:
                    return None
                if response.status_code != 200:  # the body is never read into a message
                    retried = response.status_code in RETRIED_STATUS
                    error = _Transient if retried else LiveDataUnavailable
                    raise error(f"yaanmitra HTTP {response.status_code}")
                body = b""
                async for chunk in response.aiter_bytes():
                    body += chunk
                    if len(body) > MAX_BODY_BYTES:
                        raise LiveDataUnavailable("yaanmitra body too large")
        except httpx.TimeoutException:
            raise LiveDataTimeout("yaanmitra timeout") from None
        except httpx.HTTPError:
            raise _Transient("yaanmitra unreachable") from None
        try:
            return json.loads(body)
        except ValueError:
            raise LiveDataUnavailable("yaanmitra malformed response") from None

    async def _cached(self, key: str, ttl_s: float, load: Callable[[], Awaitable[T]]) -> T:
        """A fresh kept answer, else one shared request for every caller asking the same."""
        kept = self._cache.get(key)
        if kept is not None and self._clock() - kept[0] < ttl_s:
            logger.info("yaanmitra cache hit")
            return kept[1]  # type: ignore[no-any-return]  # the cache holds each loader's T
        waiting = self._inflight.get(key)
        if waiting is not None:
            return await asyncio.shield(waiting)
        future: asyncio.Future[Any] = asyncio.get_running_loop().create_future()
        self._inflight[key] = future
        try:
            value = await load()
        except BaseException as exc:
            future.set_exception(exc)
            future.exception()  # marks it retrieved when no one else waited
            raise
        else:
            self._cache[key] = (self._clock(), value)
            future.set_result(value)
            return value
        finally:
            del self._inflight[key]

    async def find_place(self, query: str) -> YaanPlace | None:
        """The best match for a city name, alias or station or airport code; None if unknown."""
        text = " ".join(query.split())[:60]
        if not text:
            return None

        async def load() -> YaanPlace | None:
            body = await self._request("/places", {"q": text})
            places = body.get("places") if isinstance(body, dict) else None
            if body is not None and not isinstance(places, list):
                raise LiveDataUnavailable("yaanmitra malformed places")
            return next((p for p in map(_place, places or []) if p is not None), None)

        return await self._cached(f"place:{text.casefold()}", PLACE_TTL_S, load)

    async def route(
        self, origin_id: str, destination_id: str, day: date, passengers: int
    ) -> FareRoute | None:
        """Every way from one place to the other on ``day``; None when Yaanmitra has no route."""
        if not (PLACE_ID.match(origin_id) and PLACE_ID.match(destination_id)):
            raise ValueError("invalid place id")
        if not 1 <= passengers <= MAX_PASSENGERS:
            raise ValueError("passengers must be 1 to 9")
        path = f"/routes/{quote(origin_id, safe='')}/{quote(destination_id, safe='')}"
        params = {"date": day.isoformat(), "passengers": passengers}

        async def load() -> FareRoute | None:
            body = await self._request(path, params)
            if body is None:
                return None
            route = parse_route(body, datetime.now().astimezone())
            logger.info(
                "yaanmitra route data=%s modes=%d options=%d",
                route.data,
                len(route.modes),
                sum(len(m.options) for m in route.modes),
            )
            return route

        return await self._cached(f"route:{path}:{day}:{passengers}", ROUTE_TTL_S, load)


@lru_cache(maxsize=1)
def fares(timeout_s: float) -> YaanmitraFares:
    """The process's client: one throttle, one cache."""
    return YaanmitraFares(timeout_s)
