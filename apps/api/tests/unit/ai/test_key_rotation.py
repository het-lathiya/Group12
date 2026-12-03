"""Key rotation: comma-separated GEMINI_API_KEY and GROQ_API_KEY (app/ai/factory.py).

No network: the providers are built but never called.
"""

from collections.abc import Iterator
from typing import Any

import pytest

from app.ai import factory
from app.ai.errors import ProviderQuotaExhausted
from app.ai.providers.mock import MockProvider
from app.core.config import Settings

KEYS = "rot-key-a-not-real, rot-key-b-not-real,rot-key-c-not-real"


@pytest.fixture(autouse=True)
def fresh_provider_cache() -> Iterator[None]:
    factory.reset_provider_cache()
    yield
    factory.reset_provider_cache()


def settings(**overrides: Any) -> Settings:
    values: dict[str, Any] = {
        "app_env": "test",
        "ai_provider": "GEMINI",
        "gemini_api_key": KEYS,
        "gemini_model_id": "m",
        **overrides,
    }
    return Settings(**values)


def api_key(provider: object) -> str:
    return str(getattr(provider, "_api_key"))  # noqa: B009  # the adapter's private key field


def test_each_generation_takes_the_next_key_in_turn() -> None:
    s = settings()
    primary = factory.get_provider(s)
    picked = [api_key(factory.next_provider(primary, s)) for _ in range(4)]
    assert picked == [
        "rot-key-a-not-real",
        "rot-key-b-not-real",
        "rot-key-c-not-real",
        "rot-key-a-not-real",
    ]
    assert api_key(primary) == "rot-key-a-not-real"  # start-up, health and RAG use the first key


def test_a_key_with_an_open_breaker_is_skipped_until_all_are_open() -> None:
    s = settings()
    primary = factory.get_provider(s)
    pool = [factory.next_provider(primary, s) for _ in range(3)]
    factory.breaker_for(pool[1]).record_failure(ProviderQuotaExhausted())

    assert [factory.next_provider(primary, s) for _ in range(3)] == [pool[0], pool[2], pool[2]]

    for provider in pool:
        factory.breaker_for(provider).record_failure(ProviderQuotaExhausted())
    assert factory.next_provider(primary, s) in pool  # the pipeline then handles the open breaker


def test_one_key_and_other_providers_are_unchanged() -> None:
    one = settings(gemini_api_key="rot-single-key-not-real")
    primary = factory.get_provider(one)
    assert factory.next_provider(primary, one) is primary

    other = MockProvider("ok", app_env="test")
    assert factory.next_provider(other, settings()) is other
    assert factory.next_provider(other, settings(ai_provider="MOCK")) is other


def test_groq_keys_rotate_and_embed_with_the_first_gemini_key() -> None:
    s = settings(groq_api_key="rot-groq-a-not-real,rot-groq-b-not-real", groq_model_id="g")
    picked = [factory.get_groq_provider(s) for _ in range(3)]
    assert None not in picked
    assert [api_key(p) for p in picked] == [
        "rot-groq-a-not-real",
        "rot-groq-b-not-real",
        "rot-groq-a-not-real",
    ]
    embeddings = getattr(picked[0], "_embeddings")  # noqa: B009  # the delegated provider
    assert api_key(embeddings) == "rot-key-a-not-real"


def test_other_keys_follow_the_failed_one_and_skip_open_breakers() -> None:
    s = settings()
    primary = factory.get_provider(s)
    a, b, c = (factory.next_provider(primary, s) for _ in range(3))
    assert factory.other_keys(b, s) == [c, a]
    factory.breaker_for(c).record_failure(ProviderQuotaExhausted())
    assert factory.other_keys(b, s) == [a]
    assert factory.other_keys(MockProvider("ok", app_env="test"), s) == []
    assert factory.other_keys(a, settings(gemini_api_key="rot-single-key-not-real")) == []


def test_a_wrong_or_revoked_gemini_key_is_an_auth_error() -> None:
    """Gemini answers a bad key with HTTP 400 and reason API_KEY_INVALID (seen live)."""
    from httpx import Headers

    from app.ai.errors import ProviderAuthError, ProviderBadRequest
    from app.ai.providers import gemini

    body = [{"error": {"code": 400, "details": [{"reason": "API_KEY_INVALID"}]}}]
    error = gemini.map_status_error(400, gemini._error_code(body), Headers())
    assert isinstance(error, ProviderAuthError)
    other = gemini.map_status_error(400, gemini._error_code({"error": {"code": 400}}), Headers())
    assert isinstance(other, ProviderBadRequest)
