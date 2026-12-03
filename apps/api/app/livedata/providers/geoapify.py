"""Wikidata and Wikipedia links for places that have none, from Geoapify (OpenStreetMap data).

Curated places carry no OSM links, so the Commons photo step (``app.places.photos``) skips them.
This adapter finds the OSM feature with the place's name near its coordinates and returns that
feature's ``wikidata`` and ``wikipedia`` values; the photo itself still comes from Commons. A
feature whose name does not match is refused, so a nearby but different place never lends its
photo. Free plan: 3,000 credits a day, at most 5 requests a second; two requests per place.
The key is sent only to api.geoapify.com and never logged.
"""

import asyncio
import difflib
import re
from collections.abc import Awaitable, Callable
from typing import Any, Final

import httpx

from app.livedata.normalise import osm_wikidata, osm_wikipedia
from app.livedata.providers.base import LiveDataUnavailable

GEOCODE_URL: Final = "https://api.geoapify.com/v1/geocode/search"
DETAILS_URL: Final = "https://api.geoapify.com/v2/place-details"
SEARCH_RADIUS_M: Final = 1000
REQUEST_GAP_S: Final = 0.25  # below the free plan's 5 requests a second
NAME_MATCH_RATIO: Final = 0.75
_BRACKETS: Final = re.compile(r"\s*\(.*?\)")


def _plain(name: str) -> str:
    """Lower case, no bracketed alias, letters, digits and spaces only."""
    return re.sub(r"[^a-z0-9 ]", "", _BRACKETS.sub("", name.casefold())).strip()


def same_place(ours: str, theirs: str) -> bool:
    """True when the two names name the same place (one contains the other, or close spelling)."""
    a, b = _plain(ours), _plain(theirs)
    if not a or not b:
        return False
    return a in b or b in a or difflib.SequenceMatcher(None, a, b).ratio() >= NAME_MATCH_RATIO


class GeoapifyLinks:
    def __init__(
        self,
        api_key: str,
        timeout_s: float,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._api_key = api_key
        self._timeout_s = timeout_s
        self._sleep = sleep
        self._transport = transport

    async def _get(self, client: httpx.AsyncClient, url: str, params: dict[str, Any]) -> Any:
        await self._sleep(REQUEST_GAP_S)
        try:
            response = await client.get(url, params={**params, "apiKey": self._api_key})
        except httpx.HTTPError:
            raise LiveDataUnavailable("geoapify unreachable") from None
        if response.status_code != 200:  # the body may echo the request: never read into a message
            raise LiveDataUnavailable(f"geoapify HTTP {response.status_code}")
        try:
            return response.json()
        except ValueError:
            raise LiveDataUnavailable("malformed response") from None

    async def find(
        self, places: list[tuple[str, float, float]]
    ) -> dict[int, tuple[str | None, str | None]]:
        """(wikipedia ``lang:Title``, wikidata Q-id) by index into ``places`` (name, lat, lon);
        places with no matching feature or no link are left out."""
        found: dict[int, tuple[str | None, str | None]] = {}
        async with httpx.AsyncClient(timeout=self._timeout_s, transport=self._transport) as client:
            for index, (name, lat, lon) in enumerate(places):
                geocoded = await self._get(
                    client,
                    GEOCODE_URL,
                    {
                        "text": _BRACKETS.sub("", name),
                        "filter": f"circle:{lon},{lat},{SEARCH_RADIUS_M}",
                        "bias": f"proximity:{lon},{lat}",
                        "limit": 1,
                    },
                )
                features = geocoded.get("features") if isinstance(geocoded, dict) else None
                if not features:
                    continue
                props = features[0].get("properties") or {}
                if not same_place(name, str(props.get("name") or "")) or not props.get("place_id"):
                    continue
                details = await self._get(
                    client, DETAILS_URL, {"id": props["place_id"], "features": "details"}
                )
                feats = details.get("features") if isinstance(details, dict) else None
                detail = (feats[0].get("properties") or {}) if feats else {}
                merged = {
                    **(detail.get("datasource") or {}).get("raw", {}),
                    **(detail.get("wiki_and_media") or {}),
                }
                tags = {k: v for k, v in merged.items() if isinstance(v, str)}
                link = (osm_wikipedia(tags), osm_wikidata(tags))  # validated: only safe values
                if link != (None, None):
                    found[index] = link
        return found
