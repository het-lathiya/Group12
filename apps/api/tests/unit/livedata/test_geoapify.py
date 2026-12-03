"""Geoapify place links (app/livedata/providers/geoapify.py). No request leaves the process."""

import asyncio
from typing import Any

import httpx
import pytest
from pydantic import SecretStr

from app.core.config import Settings
from app.livedata import factory
from app.livedata.providers.base import LiveDataUnavailable
from app.livedata.providers.geoapify import DETAILS_URL, GEOCODE_URL, GeoapifyLinks, same_place

KEY = "geoapify-test-key-not-real"


@pytest.mark.parametrize(
    ("ours", "theirs", "same"),
    [
        ("Kankaria Lake", "Kankaria Lake", True),
        ("Indroda Nature Park (Indroda Dinosaur Park)", "Indroda Nature Park", True),
        ("Teen Darwaza Market", "Teen Darwaza", True),
        ("Sidi Saiyyed Mosque", "Sidi Saiyed Mosque", True),
        ("Rani no Hajiro", "Church of North India", False),  # seen live: a nearby other place
        ("Pakwan Dining Hall", "Atithi Dining Hall", False),
        ("Lake", "", False),
    ],
)
def test_same_place(ours: str, theirs: str, same: bool) -> None:
    assert same_place(ours, theirs) is same


class Api:
    """Answers geocode and details calls from fixed bodies; notes every request."""

    def __init__(self, geocode: Any, details: Any, status: int = 200) -> None:
        self.geocode, self.details, self.status = geocode, details, status
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        url = str(request.url).split("?")[0]
        body = self.geocode if url == GEOCODE_URL else self.details
        assert url in (GEOCODE_URL, DETAILS_URL)
        return httpx.Response(self.status, json=body)


async def _no_wait(_: float) -> None:
    return None


def links(api: Api, name: str = "Kankaria Lake") -> dict[int, tuple[str | None, str | None]]:
    finder = GeoapifyLinks(KEY, 5, sleep=_no_wait, transport=httpx.MockTransport(api))
    return asyncio.run(finder.find([(name, 23.006, 72.601)]))


def feature(**props: Any) -> dict[str, Any]:
    return {"features": [{"properties": props}]}


def test_a_matching_place_gives_its_validated_links() -> None:
    api = Api(
        feature(name="Kankaria Lake", place_id="abc"),
        feature(
            wiki_and_media={"wikidata": "Q16384", "wikipedia": "en:Kankaria Lake"},
            datasource={"raw": {"wikidata": "Q16384", "osm_id": 123}},
        ),
    )
    assert links(api) == {0: ("en:Kankaria Lake", "Q16384")}
    assert all(r.url.params["apiKey"] == KEY for r in api.requests)
    assert api.requests[0].url.params["filter"] == "circle:72.601,23.006,1000"


def test_a_different_name_is_refused_without_a_details_call() -> None:
    api = Api(feature(name="Church of North India", place_id="x"), feature())
    assert links(api, "Rani no Hajiro") == {}
    assert len(api.requests) == 1


def test_unsafe_link_values_are_not_returned() -> None:
    api = Api(
        feature(name="Kankaria Lake", place_id="abc"),
        feature(wiki_and_media={"wikidata": "Q1; drop", "wikipedia": "not a link"}),
    )
    assert links(api) == {}


def test_an_error_names_the_status_never_the_key() -> None:
    with pytest.raises(LiveDataUnavailable) as raised:
        links(Api({}, {}, status=401))
    assert str(raised.value) == "geoapify HTTP 401"
    assert KEY not in str(raised.value)


@pytest.mark.parametrize(("key", "on"), [("", False), ("<Geoapify key>", False), (KEY, True)])
def test_the_finder_is_built_only_with_a_key(key: str, on: bool) -> None:
    finder = factory.get_link_finder(Settings(geoapify_api_key=SecretStr(key)))
    assert (finder is not None) is on
