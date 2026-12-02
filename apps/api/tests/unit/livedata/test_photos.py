"""IMD-230 place photos: Wikipedia page image / Wikidata P18 → Commons, allowed licences only.

Recorded-shape SAMPLE responses in ``tests/fixtures/livedata``; respx answers every call, so no
request leaves the process.
"""

import json
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs

import httpx
import pytest
import respx

from app.livedata.normalise import osm_wikidata, osm_wikipedia
from app.livedata.providers.base import LiveDataTimeout, LiveDataUnavailable
from app.livedata.providers.wiki import (
    COMMONS_API,
    WIKIDATA_API,
    WikimediaPhotos,
    allowed_licence,
    image_from_info,
    plain_credit,
)

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures" / "livedata"
USER_AGENT = "AITravelPlanner-test/1.0 (contact: team@example.org)"
EN_API = "https://en.wikipedia.org/w/api.php"


def load(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def titles(call: Any, key: str = "titles") -> list[str]:
    return parse_qs(call.request.url.query.decode())[key][0].split("|")


@pytest.mark.parametrize(
    ("name", "allowed"),
    [
        ("CC0", True),
        ("CC0 1.0", True),
        ("Public domain", True),
        ("PD-old-70", True),
        ("CC BY 2.0", True),
        ("CC BY-SA 4.0", True),
        ("CC-BY-SA-3.0", True),
        ("cc by-sa 2.5 in", True),
        ("Fair use", False),
        ("CC BY-NC 2.0", False),
        ("CC BY-NC-SA 4.0", False),
        ("CC BY-ND 4.0", False),
        ("CC BY-NC-ND 3.0", False),
        ("GFDL", False),
        ("All rights reserved", False),
        ("", False),
    ],
)
def test_allowed_licences(name: str, allowed: bool) -> None:
    assert allowed_licence(name) is allowed


def test_artist_html_is_stripped_and_capped() -> None:
    raw = '<a href="//commons.wikimedia.org/wiki/User:X">Ann &amp; Bo</a>\n<i>(SAMPLE)</i>'
    assert plain_credit(raw) == "Ann & Bo (SAMPLE)"
    assert len(plain_credit("<b>" + "x" * 500 + "</b>")) == 200


def test_images_from_other_hosts_or_too_wide_are_refused() -> None:
    info = {
        "thumburl": "https://upload.wikimedia.org/x/500px-a.jpg",
        "thumbwidth": 500,
        "descriptionurl": "https://commons.wikimedia.org/wiki/File:A.jpg",
        "extmetadata": {"LicenseShortName": {"value": "CC0"}, "Artist": {"value": "Ann"}},
    }
    assert image_from_info(info) is not None
    assert image_from_info({**info, "thumbwidth": 960}) is None
    assert image_from_info({**info, "thumburl": "https://evil.example/a.jpg"}) is None
    assert image_from_info({**info, "thumburl": "http://upload.wikimedia.org/a.jpg"}) is None
    assert image_from_info({**info, "descriptionurl": "https://evil.example/File:A"}) is None
    assert image_from_info({k: v for k, v in info.items() if k != "thumburl"}) is None


def test_osm_links_are_validated() -> None:
    assert osm_wikidata({"wikidata": "Q42"}) == "Q42"
    assert osm_wikidata({"wikidata": "Q1;Q2"}) is None
    assert osm_wikidata({"wikidata": "q42"}) is None
    assert osm_wikipedia({"wikipedia": "en:City  Palace, Udaipur"}) == "en:City Palace, Udaipur"
    assert osm_wikipedia({"wikipedia": "hi:सिटी पैलेस"}) == "hi:सिटी पैलेस"
    assert osm_wikipedia({"wikipedia": "City Palace"}) is None
    assert osm_wikipedia({"wikipedia": "evil.example/x:Title"}) is None
    assert osm_wikipedia({"wikipedia": "en:A|B"}) is None


@pytest.mark.asyncio
async def test_photos_keep_allowed_licences_and_drop_the_rest() -> None:
    with respx.mock(assert_all_called=True) as router:
        pedia = router.get(EN_API).respond(200, json=load("wikipedia_pageimages_sample.json"))
        wikidata = router.get(WIKIDATA_API).respond(200, json=load("wikidata_entities_sample.json"))
        commons = router.get(COMMONS_API).respond(200, json=load("commons_imageinfo_sample.json"))
        result = await WikimediaPhotos(10, USER_AGENT).fetch(
            [
                "en:City_Palace_(SAMPLE)",
                "en:Old Fort (SAMPLE)",
                "en:Lake Garden (SAMPLE)",
                "en:Nowhere Hall (SAMPLE)",
                "bad host!:Title",
            ],
            ["Q9100004", "Q9100005", "Q9100006"],
        )

    assert set(result.images) == {
        "en:City_Palace_(SAMPLE)",
        "en:Old Fort (SAMPLE)",
        "en:Lake Garden (SAMPLE)",  # no page image: the page's Wikidata item P18
    }
    assert (result.found, result.dropped) == (5, 2)  # Fair use and CC BY-NC-SA dropped
    palace = result.images["en:City_Palace_(SAMPLE)"]
    assert palace.url.startswith("https://upload.wikimedia.org/")
    assert palace.url.endswith("640px-City_Palace_SAMPLE.jpg")
    assert palace.credit == "Sample Photographer & Co (SAMPLE)"
    assert (palace.license, palace.license_url) == (
        "CC BY-SA 4.0",
        "https://creativecommons.org/licenses/by-sa/4.0",
    )
    assert palace.source_url == "https://commons.wikimedia.org/wiki/File:City_Palace_SAMPLE.jpg"
    fort = result.images["en:Old Fort (SAMPLE)"]
    assert (fort.license, fort.license_url) == ("Public domain", None)
    lake = result.images["en:Lake Garden (SAMPLE)"]
    # A thumb.wikimedia.org thumbnail is stored on upload.wikimedia.org, without the utm query.
    assert lake.url == (
        "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ef/"
        "Lake_Garden_SAMPLE.jpg/500px-Lake_Garden_SAMPLE.jpg"
    )
    assert lake.license == "CC0"
    assert lake.license_url == "https://creativecommons.org/publicdomain/zero/1.0/deed.en"

    assert titles(pedia.calls.last) == [
        "City_Palace_(SAMPLE)",
        "Old Fort (SAMPLE)",
        "Lake Garden (SAMPLE)",
        "Nowhere Hall (SAMPLE)",
    ]
    params = parse_qs(pedia.calls.last.request.url.query.decode())
    assert params["prop"] == ["pageimages|pageprops"]
    assert params["pithumbsize"] == ["500"]
    assert titles(wikidata.calls.last, "ids") == ["Q9100004", "Q9100005", "Q9100006", "Q9100003"]
    assert parse_qs(commons.calls.last.request.url.query.decode())["iiurlwidth"] == ["500"]
    for route in (pedia, wikidata, commons):
        for call in route.calls:
            assert call.request.headers["User-Agent"] == USER_AGENT
            assert call.request.url.host in {
                "en.wikipedia.org",
                "www.wikidata.org",
                "commons.wikimedia.org",
            }


@pytest.mark.asyncio
async def test_wikidata_only_places_use_p18() -> None:
    with respx.mock(assert_all_called=True) as router:
        router.get(WIKIDATA_API).respond(200, json=load("wikidata_entities_sample.json"))
        router.get(COMMONS_API).respond(200, json=load("commons_imageinfo_sample.json"))
        result = await WikimediaPhotos(10, USER_AGENT).fetch([], ["Q9100003"])
    assert list(result.images) == ["Q9100003"]
    assert result.images["Q9100003"].credit == "Sample Walker"


@pytest.mark.asyncio
async def test_titles_are_sent_at_most_fifty_per_call() -> None:
    empty = {"batchcomplete": True, "query": {"pages": []}}
    with respx.mock() as router:  # no page image and no item: no Wikidata or Commons call
        pedia = router.get(EN_API).respond(200, json=empty)
        links = [f"en:Place {i} (SAMPLE)" for i in range(120)]
        result = await WikimediaPhotos(10, USER_AGENT).fetch(links, [])
    assert [len(titles(call)) for call in pedia.calls] == [50, 50, 20]
    assert result.images == {}


@pytest.mark.asyncio
async def test_a_timeout_is_a_safe_error() -> None:
    with respx.mock() as router:
        router.get(EN_API).mock(side_effect=httpx.ReadTimeout("slow"))
        with pytest.raises(LiveDataTimeout):
            await WikimediaPhotos(10, USER_AGENT).fetch(["en:X"], [])


@pytest.mark.asyncio
async def test_maxlag_is_retried_after_five_seconds_then_given_up() -> None:
    waits: list[float] = []

    async def sleep(seconds: float) -> None:
        waits.append(seconds)

    lagged = {
        "error": {"code": "maxlag", "info": "Waiting for a database server: 6 seconds lagged."}
    }
    with respx.mock() as router:
        route = router.get(EN_API)
        route.side_effect = [
            httpx.Response(200, json=lagged),
            httpx.Response(200, json={"batchcomplete": True, "query": {"pages": []}}),
        ]
        result = await WikimediaPhotos(10, USER_AGENT, sleep=sleep).fetch(["en:X"], [])
    assert (route.call_count, waits, result.images) == (2, [5.0], {})

    waits.clear()
    with respx.mock() as router:
        route = router.get(EN_API).respond(200, json=lagged)
        with pytest.raises(LiveDataUnavailable, match="maxlag"):
            await WikimediaPhotos(10, USER_AGENT, sleep=sleep).fetch(["en:X"], [])
    assert (route.call_count, waits) == (3, [5.0, 5.0])
