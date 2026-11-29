"""N5 (RUN-112): test settings ignore a local provider, provider keys and database URL."""

import pytest
from conftest import isolated_settings
from fixtures.db import get_test_database_url

from app.core.config import get_settings


def test_ambient_gemini_provider_and_keys_resolve_to_mock(monkeypatch: pytest.MonkeyPatch) -> None:
    # As if the shell or apps/api/.env held them before the test session's isolation ran.
    monkeypatch.setenv("AI_PROVIDER", "GEMINI")
    monkeypatch.setenv("GEMINI_API_KEY", "fake-gemini-key")
    monkeypatch.setenv("GEMINI_MODEL_ID", "fake-model")
    monkeypatch.setenv("GROQ_API_KEY", "fake-groq-key")
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://u:p@db.invalid:5432/elsewhere")

    with isolated_settings():
        settings = get_settings()

    assert settings.ai_provider == "MOCK"
    assert settings.gemini_api_key.get_secret_value() == ""
    assert settings.gemini_model_id == ""
    assert settings.groq_api_key.get_secret_value() == ""
    assert settings.database_url.get_secret_value() == get_test_database_url()


def test_a_value_the_test_sets_itself_still_wins(monkeypatch: pytest.MonkeyPatch) -> None:
    with isolated_settings():
        monkeypatch.setenv("AI_PROVIDER", "GROQ")
        get_settings.cache_clear()
        assert get_settings().ai_provider == "GROQ"
