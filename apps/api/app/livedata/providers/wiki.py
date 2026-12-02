"""MediaWiki guide-source client for Wikivoyage and Wikipedia (Amendment A2 §6.5, §7.1; IMP-723).

The only MediaWiki HTTP calls of the live-data module. Requests are serial, carry ``maxlag=5`` and
the identifying ``User-Agent``, and follow the ORS client conventions (one attempt, a timeout from
settings, safe error messages). At most one page per source is read (A2 §7.3: two per import). A
page that does not exist gives no sections for that source; it is not an error. Logs hold counts.
"""

import asyncio
import html
import logging
import re
from collections.abc import Awaitable, Callable, Sequence
from typing import Any, Final, Literal
from urllib.parse import urlsplit

import httpx

from app.livedata.providers.base import (
    LiveDataRateLimited,
    LiveDataTimeout,
    LiveDataUnavailable,
    PhotoResult,
    PlaceImage,
    WikiSection,
)

logger = logging.getLogger(__name__)

WIKIVOYAGE_API: Final = "https://en.wikivoyage.org/w/api.php"
WIKIPEDIA_API: Final = "https://en.wikipedia.org/w/api.php"
GEOSEARCH_RADIUS_M: Final = 10_000
MAXLAG_S: Final = 5
INTRODUCTION: Final = "Introduction"

Source = Literal["wikivoyage", "wikipedia"]
SOURCES: Final[tuple[tuple[Source, str], ...]] = (
    ("wikivoyage", WIKIVOYAGE_API),
    ("wikipedia", WIKIPEDIA_API),
)

# A level-2 heading line of a plain-text extract: "== See ==" (not "=== Museums ===").
_HEADING: Final = re.compile(r"^==(?!=)\s*(?P<title>[^=].*?)\s*(?<!=)==\s*$")
_COMMON: Final[dict[str, str | int]] = {
    "action": "query",
    "format": "json",
    "formatversion": 2,
    "maxlag": MAXLAG_S,
}


def split_sections(extract: str) -> list[tuple[int, str, str]]:
    """``(index, heading, text)`` for each level-2 section with text; the lead is index 0."""
    sections: list[tuple[int, str, list[str]]] = [(0, INTRODUCTION, [])]
    for line in extract.splitlines():
        match = _HEADING.match(line.strip())
        if match:
            sections.append((len(sections), match.group("title"), []))
        else:
            sections[-1][2].append(line)
    result = []
    for index, heading, lines in sections:
        text = "\n".join(lines).strip()
        if text:
            result.append((index, heading, text))
    return result


def _coordinates(page: dict[str, Any]) -> tuple[float | None, float | None]:
    """The page's primary coordinates (the API's default), or ``(None, None)``."""
    listed = page.get("coordinates")
    if not listed:
        return None, None
    return float(listed[0]["lat"]), float(listed[0]["lon"])


async def _query(
    client: httpx.AsyncClient, api: str, params: dict[str, str | int], user_agent: str
) -> Any:
    """One MediaWiki API GET with the identifying ``User-Agent``; errors mapped to the three."""
    try:
        response = await client.get(
            api, params={**_COMMON, **params}, headers={"User-Agent": user_agent}
        )
        response.raise_for_status()
        body = response.json()
    except httpx.TimeoutException:
        raise LiveDataTimeout("timeout") from None
    except httpx.HTTPStatusError as exc:
        status = exc.response.status_code
        if status == 429:
            raise LiveDataRateLimited("http 429") from None
        raise LiveDataUnavailable(f"http {status}") from None
    except httpx.HTTPError:
        raise LiveDataUnavailable("connection") from None
    except (ValueError, LookupError, TypeError):
        raise LiveDataUnavailable("malformed response") from None
    if not isinstance(body, dict):
        raise LiveDataUnavailable("malformed response")
    error = body.get("error")
    if isinstance(error, dict):
        raise LiveDataUnavailable("maxlag" if error.get("code") == "maxlag" else "api error")
    return body


class MediaWikiGuides:
    """``GuideSourceProvider``: plain-text sections of the Wikivoyage and Wikipedia pages."""

    def __init__(
        self,
        timeout_s: float,
        user_agent: str,
        sources: tuple[tuple[Source, str], ...] = SOURCES,
    ) -> None:
        self._timeout_s = timeout_s
        self._user_agent = user_agent
        self._sources = sources

    async def _query(
        self, client: httpx.AsyncClient, api: str, params: dict[str, str | int]
    ) -> Any:
        return await _query(client, api, params, self._user_agent)

    async def _page(self, client: httpx.AsyncClient, api: str, title: str) -> dict[str, Any] | None:
        body = await self._query(
            client,
            api,
            {
                "prop": "extracts|info|coordinates",
                "explaintext": 1,
                "exsectionformat": "wiki",
                "inprop": "url",
                "redirects": 1,
                "titles": title,
            },
        )
        pages = body["query"]["pages"]
        if not isinstance(pages, list) or not pages:
            return None
        page = pages[0]
        if not isinstance(page, dict) or page.get("missing") or page.get("invalid"):
            return None
        return page

    async def _geosearch(
        self, client: httpx.AsyncClient, api: str, lat: float, lon: float
    ) -> str | None:
        body = await self._query(
            client,
            api,
            {
                "list": "geosearch",
                "gscoord": f"{float(lat)}|{float(lon)}",
                "gsradius": GEOSEARCH_RADIUS_M,
                "gslimit": 1,
            },
        )
        hits = body["query"]["geosearch"]
        if not isinstance(hits, list) or not hits:
            return None
        title = hits[0]["title"]
        return title if isinstance(title, str) and title else None

    async def _source(
        self, client: httpx.AsyncClient, source: Source, api: str, name: str, lat: float, lon: float
    ) -> list[WikiSection]:
        page = await self._page(client, api, name)
        if page is None:
            title = await self._geosearch(client, api, lat, lon)
            page = await self._page(client, api, title) if title else None
        if page is None:
            return []
        page_id = int(page["pageid"])
        revision_id = int(page["lastrevid"])
        page_title = str(page["title"])
        page_url = str(page["fullurl"])
        page_lat, page_lon = _coordinates(page)
        extract = page.get("extract") or ""
        if not isinstance(extract, str):
            raise TypeError("extract is not text")
        return [
            WikiSection(
                source=source,
                page_id=page_id,
                revision_id=revision_id,
                page_title=page_title,
                page_url=page_url,
                index=index,
                heading=heading,
                text=text,
                page_lat=page_lat,
                page_lon=page_lon,
            )
            for index, heading, text in split_sections(extract)
        ]

    async def fetch(self, name: str, lat: float, lon: float) -> list[WikiSection]:
        """Sections of the Wikivoyage page, then the Wikipedia page, for the settlement."""
        sections: list[WikiSection] = []
        try:
            async with httpx.AsyncClient(timeout=self._timeout_s) as client:
                for source, api in self._sources:
                    found = await self._source(client, source, api, name, lat, lon)
                    logger.info("mediawiki source=%s sections=%d", source, len(found))
                    sections.extend(found)
        except (ValueError, LookupError, TypeError):
            raise LiveDataUnavailable("malformed response") from None
        return sections


# ---- IMD-230: place photos from Wikimedia Commons ----------------------------------------------

WIKIDATA_API: Final = "https://www.wikidata.org/w/api.php"
COMMONS_API: Final = "https://commons.wikimedia.org/w/api.php"
IMAGE_HOST: Final = "upload.wikimedia.org"
# Wikimedia serves fixed thumbnail widths (…, 330, 500, 960, …) and rounds a request up, so 640
# can come back 960 px wide; 500 is the largest standard width within the 640 px limit.
THUMB_WIDTH_PX: Final = 500
MAX_WIDTH_PX: Final = 640
# Commons now answers with thumb.wikimedia.org thumbnails; the same path is served by
# upload.wikimedia.org, the one image host allowed (IMD-230).
THUMB_HOST: Final = "thumb.wikimedia.org"
TITLES_PER_CALL: Final = 50  # the MediaWiki limit for a normal client
CREDIT_MAX_CHARS: Final = 200
MAXLAG_ATTEMPTS: Final = 3
MAXLAG_WAIT_S: Final = 5.0
_TAG: Final = re.compile(r"<[^>]*>")
_LANG: Final = re.compile(r"[a-z]{2,3}(?:-[a-z]{2,8})*")
# CC0, public domain and CC BY / CC BY-SA of any version; never NC or ND (IMD-230).
_ALLOWED_LICENCE: Final = re.compile(
    r"cc0(?:[ -].*)?|public domain.*|pd(?:[ -].*)?|cc[ -]by(?:-sa)?(?:[ -]\d.*)?"
)


def allowed_licence(short_name: str) -> bool:
    """True for CC0, public domain, CC BY and CC BY-SA (any version); NC, ND and the rest no."""
    name = " ".join(short_name.casefold().split())
    if re.search(r"\b(?:nc|nd)\b", name):
        return False
    return _ALLOWED_LICENCE.fullmatch(name) is not None


def plain_credit(artist_html: str) -> str:
    """The Commons ``Artist`` as plain text: tags stripped, entities decoded, at most 200 chars."""
    text = " ".join(html.unescape(_TAG.sub(" ", artist_html)).split())
    return text[:CREDIT_MAX_CHARS].rstrip()


def _meta(extmetadata: Any, key: str) -> str:
    value = extmetadata.get(key, {}).get("value") if isinstance(extmetadata, dict) else None
    return value.strip() if isinstance(value, str) else ""


def image_from_info(info: Any) -> PlaceImage | None:
    """One Commons ``imageinfo`` entry as a place image, or None when it may not be used."""
    if not isinstance(info, dict):
        return None
    url = info.get("thumburl")  # never the original file, whose width is unknown
    source = info.get("descriptionurl")
    if not isinstance(url, str) or not isinstance(source, str):
        return None
    image = urlsplit(url)
    if image.scheme == "https" and image.hostname == THUMB_HOST:
        image = image._replace(netloc=IMAGE_HOST)
    if image.scheme != "https" or image.hostname != IMAGE_HOST:
        return None
    url = image._replace(query="", fragment="").geturl()  # drops Commons' utm_* tracking
    width = info.get("thumbwidth")
    if isinstance(width, int) and width > MAX_WIDTH_PX:
        return None
    if urlsplit(source).hostname != "commons.wikimedia.org":
        return None
    metadata = info.get("extmetadata")
    licence = _meta(metadata, "LicenseShortName")
    credit = plain_credit(_meta(metadata, "Artist"))
    if not allowed_licence(licence) or not credit:
        return None
    licence_url = _meta(metadata, "LicenseUrl")
    if urlsplit(licence_url).scheme not in ("https", "http"):
        licence_url = ""
    return PlaceImage(
        url=url,
        credit=credit,
        license=licence[:60],
        license_url=licence_url.replace("http://", "https://", 1) or None,
        source_url=source,
    )


def _batches(values: Sequence[str]) -> list[list[str]]:
    unique = list(dict.fromkeys(values))
    return [unique[i : i + TITLES_PER_CALL] for i in range(0, len(unique), TITLES_PER_CALL)]


def _resolved(query: dict[str, Any], titles: list[str]) -> dict[str, str]:
    """Each requested title mapped through the API's ``normalized`` and ``redirects`` lists."""
    steps = {
        str(item["from"]): str(item["to"])
        for key in ("normalized", "redirects")
        for item in query.get(key) or []
    }
    result = {}
    for title in titles:
        final = title
        for _ in range(3):  # normalised, then redirected
            final = steps.get(final, final)
        result[title] = final
    return result


class WikimediaPhotos:
    """``PhotoProvider``: Wikipedia page images and Wikidata P18, resolved on Commons (IMD-230).

    Hosts: <lang>.wikipedia.org, www.wikidata.org and commons.wikimedia.org (the image itself is
    on upload.wikimedia.org and is never fetched here). Serial calls of at most 50 titles each.
    """

    def __init__(
        self,
        timeout_s: float,
        user_agent: str,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self._timeout_s = timeout_s
        self._user_agent = user_agent
        self._sleep = sleep

    async def _get(self, client: httpx.AsyncClient, api: str, params: dict[str, str | int]) -> Any:
        """One call; a ``maxlag`` refusal (replica lag, common on Commons and Wikidata) is retried
        after the API's suggested 5 s, at most ``MAXLAG_ATTEMPTS`` times in all."""
        for attempt in range(1, MAXLAG_ATTEMPTS + 1):
            try:
                return await _query(client, api, params, self._user_agent)
            except LiveDataUnavailable as exc:
                if str(exc) != "maxlag" or attempt == MAXLAG_ATTEMPTS:
                    raise
                await self._sleep(MAXLAG_WAIT_S)
        raise AssertionError("unreachable")

    async def _wikipedia_files(
        self, client: httpx.AsyncClient, links: Sequence[str]
    ) -> tuple[dict[str, str], dict[str, str]]:
        """Files by link, and the Wikidata item of each linked page that has no free image."""
        files: dict[str, str] = {}
        items: dict[str, str] = {}
        by_lang: dict[str, list[str]] = {}
        for link in links:
            lang, _, title = link.partition(":")
            if _LANG.fullmatch(lang) and title:  # the language becomes the host name
                by_lang.setdefault(lang, []).append(title)
        for lang, titles in by_lang.items():
            for batch in _batches(titles):
                body = await self._get(
                    client,
                    f"https://{lang}.wikipedia.org/w/api.php",
                    {
                        "prop": "pageimages|pageprops",
                        "piprop": "name",
                        "pithumbsize": THUMB_WIDTH_PX,
                        "ppprop": "wikibase_item",
                        "redirects": 1,
                        "titles": "|".join(batch),
                    },
                )
                query = body.get("query") or {}
                pages = {str(p.get("title")): p for p in query.get("pages") or []}
                for title, final in _resolved(query, batch).items():
                    page = pages.get(final) or {}
                    if page.get("pageimage"):
                        files[f"{lang}:{title}"] = str(page["pageimage"])
                    elif (page.get("pageprops") or {}).get("wikibase_item"):
                        items[f"{lang}:{title}"] = str(page["pageprops"]["wikibase_item"])
        return files, items

    async def _wikidata_files(
        self, client: httpx.AsyncClient, ids: Sequence[str]
    ) -> dict[str, str]:
        """The first P18 (image) file of each Wikidata item that has one."""
        files: dict[str, str] = {}
        for batch in _batches(ids):
            body = await self._get(
                client,
                WIKIDATA_API,
                {"action": "wbgetentities", "props": "claims", "ids": "|".join(batch)},
            )
            for qid, entity in (body.get("entities") or {}).items():
                claims = (entity.get("claims") or {}).get("P18") or []
                value = (
                    claims[0].get("mainsnak", {}).get("datavalue", {}).get("value")
                    if claims
                    else None
                )
                if isinstance(value, str) and value:
                    files[str(qid)] = value
        return files

    async def _commons(
        self, client: httpx.AsyncClient, files: Sequence[str]
    ) -> dict[str, PlaceImage | None]:
        """Each file name mapped to its usable image, or None when it is refused."""
        found: dict[str, PlaceImage | None] = {}
        for batch in _batches([f"File:{name}" for name in files]):
            body = await self._get(
                client,
                COMMONS_API,
                {
                    "prop": "imageinfo",
                    "iiprop": "url|extmetadata",
                    "iiurlwidth": THUMB_WIDTH_PX,
                    "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist",
                    "titles": "|".join(batch),
                },
            )
            query = body.get("query") or {}
            pages = {str(p.get("title")): p for p in query.get("pages") or []}
            for title, final in _resolved(query, batch).items():
                infos = (pages.get(final) or {}).get("imageinfo") or [None]
                found[title.removeprefix("File:")] = image_from_info(infos[0])
        return found

    async def fetch(self, wikipedia: Sequence[str], wikidata: Sequence[str]) -> PhotoResult:
        """Images by reference: a Wikipedia page image first, else the item's Wikidata P18."""
        try:
            async with httpx.AsyncClient(timeout=self._timeout_s) as client:
                files, items = await self._wikipedia_files(client, wikipedia)
                wanted = {qid: qid for qid in wikidata} | items
                p18 = await self._wikidata_files(client, list(wanted.values()))
                files |= {ref: p18[qid] for ref, qid in wanted.items() if qid in p18}
                images = await self._commons(client, list(files.values()))
        except (ValueError, LookupError, TypeError, AttributeError):
            raise LiveDataUnavailable("malformed response") from None
        kept = {ref: image for ref, name in files.items() if (image := images.get(name))}
        dropped = sum(image is None for image in images.values())
        logger.info(
            "commons photos files=%d kept_files=%d dropped=%d places=%d",
            len(images),
            len(images) - dropped,
            dropped,
            len(kept),
        )
        return PhotoResult(images=kept, found=len(images), dropped=dropped)
