"""Live-data provider factory (Amendment A2 §7.1, §7.4; IMP-723).

``LIVE_DATA_PROVIDER`` chooses the providers: ``FAKE`` builds the offline SAMPLE fakes (local and
test only; refused in staging and production), ``LIVE`` builds the Nominatim, Overpass and
MediaWiki clients. They are built once per process. The places and RAG services take them through
the FastAPI dependencies ``get_geocoder``, ``get_places_provider`` and ``get_guide_provider``,
which tests replace with ``app.dependency_overrides``.
"""

from dataclasses import dataclass
from functools import lru_cache
from typing import TYPE_CHECKING, Final

from app.core.config import ConfigError, Settings, get_settings
from app.livedata.providers.base import (
    GeocodingProvider,
    GuideSourceProvider,
    PhotoProvider,
    PlacesProvider,
)

if TYPE_CHECKING:
    from app.livedata.providers.geoapify import GeoapifyLinks
    from app.livedata.providers.yaanmitra import YaanmitraFares

# The scenario of the fakes the factory builds; tests that need another scenario construct a fake
# themselves or override the dependency.
DEFAULT_FAKE_SCENARIO: Final = "ok"
FAKE_REFUSED: Final = "LIVE_DATA_PROVIDER: FAKE is refused in staging and production"


@dataclass(frozen=True)
class LiveProviders:
    geocoder: GeocodingProvider
    places: PlacesProvider
    guides: GuideSourceProvider
    photos: PhotoProvider | None = None  # None: no photo step (tests that do not need one)


def _build_fake(settings: Settings) -> LiveProviders:
    if settings.app_env not in ("local", "test"):
        raise ConfigError([FAKE_REFUSED])
    from app.livedata.providers.fake import FakeGeocoder, FakeGuides, FakePhotos, FakePlaces

    return LiveProviders(
        geocoder=FakeGeocoder(DEFAULT_FAKE_SCENARIO, app_env=settings.app_env),
        places=FakePlaces(DEFAULT_FAKE_SCENARIO, app_env=settings.app_env),
        guides=FakeGuides(DEFAULT_FAKE_SCENARIO, app_env=settings.app_env),
        photos=FakePhotos(DEFAULT_FAKE_SCENARIO, app_env=settings.app_env),
    )


def _build_live(settings: Settings) -> LiveProviders:
    from app.livedata.providers.osm import NominatimGeocoder, OverpassPlaces
    from app.livedata.providers.wiki import MediaWikiGuides, WikimediaPhotos
    from app.livedata.throttle import guard_geocoder, guard_guides, guard_places

    # A2 §7.1, §7.3: the real adapters are spaced per host and Nominatim and Overpass sit behind
    # their circuit breakers; the fakes are not wrapped.
    user_agent = settings.wiki_user_agent
    return LiveProviders(
        geocoder=guard_geocoder(
            NominatimGeocoder(settings.nominatim_base_url, settings.nominatim_timeout_s, user_agent)
        ),
        places=guard_places(
            OverpassPlaces(
                settings.overpass_base_url,
                settings.overpass_timeout_s,
                user_agent,
                retry_budget_s=settings.overpass_retry_budget_s,
                fallback_urls=settings.overpass_fallback_urls,
                fallback_timeout_s=settings.overpass_fallback_timeout_s,
            )
        ),
        guides=guard_guides(MediaWikiGuides(settings.mediawiki_timeout_s, user_agent)),
        photos=WikimediaPhotos(settings.mediawiki_timeout_s, user_agent),
    )


@lru_cache
def get_providers() -> LiveProviders:
    """The process's providers, built from the settings on first use."""
    settings = get_settings()
    if settings.live_data_provider == "LIVE":
        return _build_live(settings)
    return _build_fake(settings)


def reset_cache() -> None:
    """Forget the built providers, so the next call reads the settings again (tests)."""
    get_providers.cache_clear()


def get_link_finder(settings: Settings | None = None) -> "GeoapifyLinks | None":
    """Geoapify place links for the photo step; None when GEOAPIFY_API_KEY is empty."""
    settings = settings or get_settings()
    key = settings.geoapify_api_key.get_secret_value().strip()
    if not key or key.startswith("<"):
        return None
    from app.livedata.providers.geoapify import GeoapifyLinks

    return GeoapifyLinks(key, settings.mediawiki_timeout_s)


def get_fare_finder() -> "YaanmitraFares":
    """Intercity fares (Yaanmitra) for the budget's transport card; tests override this."""
    from app.livedata.providers.yaanmitra import fares

    return fares(get_settings().yaanmitra_timeout_s)


def get_geocoder() -> GeocodingProvider:
    return get_providers().geocoder


def get_places_provider() -> PlacesProvider:
    return get_providers().places


def get_guide_provider() -> GuideSourceProvider:
    return get_providers().guides
