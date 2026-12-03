"""Shared pytest configuration: the provider socket guard (specification §13.1) and settings.

Tests never reach a provider. Unless a test is marked ``live``, any attempt to resolve or connect
to a host in ``PROVIDER_HOSTS`` raises ``ProviderNetworkBlockedError``. Mocked HTTP (respx) and
recorded responses never open a socket, so they are not affected.

The cached settings are cleared around every test, and ``clean_settings_env`` removes every
backend variable from the environment, so a test sees only the values it sets. A developer's local
``ORS_API_KEY`` never reaches a test that is not marked ``live`` (RUN-087).
"""

import os
import socket
from collections.abc import Callable, Iterable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import date
from typing import Any

import pytest
from fixtures.auth import api_app, api_client, auth_user  # noqa: F401  # registers the auth fixtures
from fixtures.db import db_session, get_test_database_url, migrated_database_url  # noqa: F401  # registers the DB fixtures
from pydantic import SecretStr

from app.core import config
from app.core.config import Settings, get_settings
from app.rag import service as rag_service
from app.routing import client as routing_client
from app.trips import service as trips_service

# Provider API hosts the guard refuses. A pattern "*.example.org" matches example.org and every
# subdomain. Extension cards add their hosts here (§13.1: api.open-meteo.com, *.wikipedia.org,
# *.wikivoyage.org). Amendment A2 §11 (IMP-723) adds the live-data hosts: Nominatim, Overpass and
# the MediaWiki wikis; a configured mirror's host is added here too.
PROVIDER_HOSTS: tuple[str, ...] = (
    "generativelanguage.googleapis.com",  # Gemini API (google-genai)
    "api.groq.com",  # Groq chat completions (IMD-223)
    "api.heigit.org",  # OpenRouteService (api.openrouteservice.org retired 2026-11-24)
    "api.openrouteservice.org",  # the retired OpenRouteService host
    "nominatim.openstreetmap.org",  # Nominatim (live-data geocoding)
    "overpass-api.de",  # Overpass API (live-data places)
    "*.wikivoyage.org",  # MediaWiki API, Wikivoyage
    "*.wikipedia.org",  # MediaWiki API, Wikipedia
)


@pytest.fixture(autouse=True)
def isolate_embedding_pauses() -> Iterator[None]:
    """A quota pause belongs to one application process, never to another test's process."""
    # A private context keeps the shared monkeypatch fixture's socket restoration order intact.
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(rag_service, "_embedding_pauses", {})
        yield


# RUN-147: trips may not start before today. Tests that create trips use fixed dates (2026-12-04
# onwards), so the trip service's clock is pinned to this day; a test that checks the rule pins
# its own day with monkeypatch.
PINNED_TRIP_TODAY = date(2026, 11, 20)


@pytest.fixture(autouse=True)
def pin_trip_today() -> Iterator[None]:
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(trips_service, "today_in", lambda _timezone: PINNED_TRIP_TODAY)
        yield


class ProviderNetworkBlockedError(RuntimeError):
    """Raised when a test that is not marked ``live`` tries to reach a provider host.

    Not an ``OSError``: client code that falls back on network errors must not swallow it.
    """


def match_provider_host(host: object, patterns: Iterable[str] = PROVIDER_HOSTS) -> str | None:
    """Return the pattern in ``patterns`` that ``host`` matches, or None."""
    if isinstance(host, bytes):
        host = host.decode("ascii", "replace")
    if not isinstance(host, str):
        return None
    name = host.strip().rstrip(".").lower()
    for pattern in patterns:
        if pattern.startswith("*."):
            domain = pattern[2:]
            if name == domain or name.endswith("." + domain):
                return pattern
        elif name == pattern:
            return pattern
    return None


@dataclass(frozen=True)
class ProviderSocketGuard:
    """What the guard fixture yields, so tests can inspect it without importing this module."""

    active: bool
    hosts: tuple[str, ...]
    error: type[ProviderNetworkBlockedError]
    match: Callable[..., str | None]


def _refuse_provider_host(host: object, nodeid: str) -> None:
    pattern = match_provider_host(host)
    if pattern is not None:
        raise ProviderNetworkBlockedError(
            f"socket guard: {nodeid} tried to reach provider host {host!r} (matches {pattern!r}). "
            "Use the MOCK provider, recorded responses or respx, or mark the test 'live' "
            "(run only by make live-smoke)."
        )


@pytest.fixture(autouse=True)
def provider_socket_guard(request: pytest.FixtureRequest) -> Iterator[ProviderSocketGuard]:
    """Block provider hosts for every test that is not marked ``live``."""
    live = request.node.get_closest_marker("live") is not None
    guard = ProviderSocketGuard(
        active=not live,
        hosts=PROVIDER_HOSTS,
        error=ProviderNetworkBlockedError,
        match=match_provider_host,
    )
    if live:
        yield guard
        return

    nodeid = request.node.nodeid
    real_getaddrinfo = socket.getaddrinfo
    real_connect = socket.socket.connect
    real_connect_ex = socket.socket.connect_ex

    # Name resolution: covers socket.create_connection, httpx/httpcore and asyncio, which all
    # resolve the host name through socket.getaddrinfo before connecting.
    def guarded_getaddrinfo(host: Any, *args: Any, **kwargs: Any) -> Any:
        _refuse_provider_host(host, nodeid)
        return real_getaddrinfo(host, *args, **kwargs)

    # A host name passed straight to connect() is resolved inside the C socket module.
    def guarded_connect(self: socket.socket, address: Any) -> None:
        if isinstance(address, tuple) and address:
            _refuse_provider_host(address[0], nodeid)
        real_connect(self, address)

    def guarded_connect_ex(self: socket.socket, address: Any) -> int:
        if isinstance(address, tuple) and address:
            _refuse_provider_host(address[0], nodeid)
        return real_connect_ex(self, address)

    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(socket, "getaddrinfo", guarded_getaddrinfo)
        patch.setattr(socket.socket, "connect", guarded_connect)
        patch.setattr(socket.socket, "connect_ex", guarded_connect_ex)
        yield guard


# N5 (RUN-112): ambient provider and database values that a test never inherits from the shell or
# from the untracked apps/api/.env. GEMINI_* and GROQ_* are matched by prefix.
AMBIENT_FIELDS: tuple[str, ...] = ("ai_provider", "database_url", "ors_api_key")
AMBIENT_PREFIXES: tuple[str, ...] = ("gemini_", "groq_")


def _ambient_fields() -> list[str]:
    return [
        name
        for name in Settings.model_fields
        if name in AMBIENT_FIELDS or name.startswith(AMBIENT_PREFIXES)
    ]


@contextmanager
def isolated_settings() -> Iterator[None]:
    """Settings that resolve to MOCK, no provider keys and the test database, whatever the machine.

    The ambient variables are removed, and the settings accessor replaces what ``apps/api/.env``
    gives with the field default (``AI_PROVIDER`` MOCK, empty keys and model IDs) and
    ``DATABASE_URL`` with the test database URL the suite uses. Setting a variable to "" is not
    enough: ``env_ignore_empty`` then falls back to ``.env``. A variable a test sets itself after
    this runs still wins, so a test can enable a mocked adapter.
    """
    fields = _ambient_fields()
    test_database_url = SecretStr(get_test_database_url())
    load_with_local_values = config.load_settings

    def load_without_local_values() -> Settings:
        settings = load_with_local_values()
        overrides = {
            name: (
                test_database_url
                if name == "database_url"
                else Settings.model_fields[name].get_default(call_default_factory=True)
            )
            for name in fields
            if name.upper() not in os.environ
        }
        return settings.model_copy(update=overrides)

    # A private context, not the shared monkeypatch fixture: sharing it would change the order in
    # which a test's own socket patches and the socket guard are undone.
    with pytest.MonkeyPatch.context() as patch:
        for name in fields:
            patch.delenv(name.upper(), raising=False)
        # get_settings() looks load_settings up in its module at call time, so this reaches it.
        patch.setattr(config, "load_settings", load_without_local_values)
        get_settings.cache_clear()
        # The routing client caches the key it was built with, so build it afresh too.
        routing_client.get_client.cache_clear()
        yield
    get_settings.cache_clear()
    routing_client.get_client.cache_clear()


@pytest.fixture(autouse=True)
def isolate_local_provider_keys(request: pytest.FixtureRequest) -> Iterator[None]:
    """Keep the local provider, provider keys and database URL out of every non-``live`` test.

    A real key or ``AI_PROVIDER=GEMINI`` in the shell or in ``apps/api/.env`` made code that reads
    ``get_settings()`` (the import CLI path, the routing client) call a provider, which the socket
    guard refuses, so results depended on the machine (RUN-087, N5). Live tests keep their real
    environment.
    """
    if request.node.get_closest_marker("live") is not None:
        yield
        return
    with isolated_settings():
        yield


# TC-490 (Amendment A2 §3.4, IMP-730): ANY_CITY_SUITE_ON=1 runs the existing suites once with the
# switch ON. FEATURES_DISABLED=!any_city_mode then reaches every Settings a test builds from the
# environment; a value a test passes itself still wins, and ``clean_settings_env`` still gives a
# test the empty environment it asks for. Unset (the default), nothing changes.
ANY_CITY_SUITE_ON: bool = os.environ.get("ANY_CITY_SUITE_ON") == "1"
ANY_CITY_ON_FEATURES = "!any_city_mode"


@pytest.fixture(autouse=True)
def any_city_suite_on() -> Iterator[None]:
    """With ``ANY_CITY_SUITE_ON=1``, the switch is ON for the test (TC-490 record only)."""
    if not ANY_CITY_SUITE_ON:
        yield
        return
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("FEATURES_DISABLED", ANY_CITY_ON_FEATURES)
        get_settings.cache_clear()
        yield
    get_settings.cache_clear()


@pytest.fixture(autouse=True)
def reset_settings_cache() -> Iterator[None]:
    """Let each test read the settings afresh."""
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def clean_settings_env(monkeypatch: pytest.MonkeyPatch) -> pytest.MonkeyPatch:
    """Remove every backend variable (and GOOGLE_API_KEY) and stop reading ``.env``.

    Returns the monkeypatch, so the test sets only the variables it needs with ``setenv``.
    """
    for name in [*Settings.model_fields, "google_api_key"]:
        monkeypatch.delenv(name.upper(), raising=False)
    monkeypatch.setitem(Settings.model_config, "env_file", None)
    return monkeypatch
