"""A key error switches to the next configured key inside the same generation (key rotation)."""

import json
from pathlib import Path

import httpx
import pytest
from fixtures.ai import sample_request
from fixtures.groq import Calls
from fixtures.pipeline import Journal, recorded_gemini
from pydantic import SecretStr

from app.ai import factory
from app.ai.providers.base import ModelProvider
from app.ai.providers.gemini import GeminiProvider
from app.core.config import Settings

RECORDINGS = Path(__file__).resolve().parents[2] / "fixtures/provider_recordings/gemini"


def gemini(name: str) -> tuple[GeminiProvider, list[httpx.Request]]:
    """A Gemini key that answers every call with this recording; also its request log."""
    data = json.loads((RECORDINGS / f"{name}.json").read_text(encoding="utf-8"))
    sent: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        sent.append(request)
        return httpx.Response(data["http_status"], json=data["body"], headers=data["headers"])

    settings = Settings(
        gemini_api_key=SecretStr("unit-test-key-not-real"), gemini_model_id="gemini-primary"
    )
    client = httpx.AsyncClient(transport=httpx.MockTransport(answer))
    return GeminiProvider(settings, http_client=client, sleep=_no_wait), sent


async def _no_wait(_: float) -> None:
    return None


def keys(monkeypatch: pytest.MonkeyPatch, *others: ModelProvider) -> None:
    monkeypatch.setattr(factory, "other_keys", lambda failed: list(others))


def groq(monkeypatch: pytest.MonkeyPatch) -> Calls:
    calls = Calls()
    provider = calls.provider()
    monkeypatch.setattr(factory, "get_groq_provider", lambda: provider)
    return calls


@pytest.mark.parametrize("error", ["quota_429", "rate_limited_429", "permission_denied_403"])
def test_a_key_error_is_answered_by_the_next_key(
    monkeypatch: pytest.MonkeyPatch, error: str
) -> None:
    journal = Journal(monkeypatch, sample_request())
    first, _ = gemini(error)
    second = recorded_gemini("ok")
    keys(monkeypatch, second)
    groq_calls = groq(monkeypatch)

    journal.run(first)

    assert journal.completed["outcome"] == "model"
    assert groq_calls.requests == []  # the second key answered; Groq was never needed
    assert journal.failed is None


def test_every_key_out_of_quota_then_groq_answers(monkeypatch: pytest.MonkeyPatch) -> None:
    journal = Journal(monkeypatch, sample_request())
    first, first_sent = gemini("quota_429")
    second, second_sent = gemini("quota_429")
    keys(monkeypatch, second)
    groq_calls = groq(monkeypatch)

    journal.run(first)

    assert first_sent  # each key was asked
    assert second_sent
    assert len(groq_calls.requests) == 1
    assert journal.recorded_provider == "GROQ"
    assert journal.completed["outcome"] == "model"
    assert factory.breaker_for(second).state == "open"  # later generations skip it


def test_a_service_outage_goes_straight_to_groq(monkeypatch: pytest.MonkeyPatch) -> None:
    journal = Journal(monkeypatch, sample_request())
    first, _ = gemini("unavailable_503")
    second, second_sent = gemini("ok")
    keys(monkeypatch, second)
    groq_calls = groq(monkeypatch)

    journal.run(first)

    assert second_sent == []  # Gemini itself is down: another key of it would not help
    assert len(groq_calls.requests) == 1


def test_with_no_other_key_the_path_is_unchanged(monkeypatch: pytest.MonkeyPatch) -> None:
    journal = Journal(monkeypatch, sample_request())
    first, _ = gemini("permission_denied_403")
    keys(monkeypatch)
    groq_calls = groq(monkeypatch)

    journal.run(first)

    assert journal.failed == "config_error"
    assert groq_calls.requests == []


def test_a_refused_second_key_still_lets_a_rate_limit_reach_groq(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    journal = Journal(monkeypatch, sample_request())
    first, _ = gemini("rate_limited_429")
    second, second_sent = gemini("permission_denied_403")
    keys(monkeypatch, second)
    groq_calls = groq(monkeypatch)

    journal.run(first)

    assert second_sent  # the second key was asked and refused
    assert len(groq_calls.requests) == 1  # the first key's rate limit still sends it to Groq
    assert journal.recorded_provider == "GROQ"
    assert journal.failed is None
