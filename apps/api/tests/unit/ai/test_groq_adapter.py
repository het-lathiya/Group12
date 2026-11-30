"""Groq transport mapping and bounded retries (IMD-223, FR-040..FR-046), never live."""

import asyncio
import json
import logging

import httpx
import pytest
from fixtures.ai import sample_request
from fixtures.groq import MODEL, Calls, completion
from pydantic import SecretStr

from app.ai import factory
from app.ai.errors import (
    ProviderAuthError,
    ProviderBadRequest,
    ProviderError,
    ProviderInvalidOutput,
    ProviderQuotaExhausted,
    ProviderRateLimited,
    ProviderTimeout,
    ProviderUnavailable,
)
from app.ai.providers.base import ModelProvider
from app.ai.providers.groq import GroqProvider
from app.ai.providers.mock import MockProvider
from app.core.config import ConfigError, Settings, check_settings
from app.schemas.ai import ItineraryOutput, RepairContext


def test_success_reports_actual_model_usage_and_shared_interface() -> None:
    calls = Calls()
    provider = calls.provider(ai_max_output_tokens=2048)
    assert isinstance(provider, ModelProvider)
    result = asyncio.run(provider.generate_itinerary(sample_request()))
    assert result.output.unknown_place_ids(sample_request()) == []
    assert result.model_id == MODEL
    assert result.provider_request_id == "sample-completion"
    assert result.usage.model_dump() == {
        "input_tokens": 120,
        "output_tokens": 40,
        "thinking_tokens": 10,
        "total_tokens": 160,
    }
    body = json.loads(calls.requests[0].content)
    assert str(calls.requests[0].url) == "https://api.groq.com/openai/v1/chat/completions"
    assert body["max_completion_tokens"] == 2048
    assert body["response_format"]["type"] == "json_schema"
    assert body["response_format"]["json_schema"]["strict"] is True
    assert len(calls.requests) == 1


@pytest.mark.parametrize(
    ("answer", "error"),
    [
        (httpx.Response(429, headers={"retry-after": "2"}), ProviderRateLimited),
        (httpx.Response(500), ProviderUnavailable),
        (httpx.Response(503), ProviderUnavailable),
        (httpx.Response(504), ProviderUnavailable),
        (httpx.ConnectError("sensitive transport text"), ProviderUnavailable),
        (httpx.ReadTimeout("sensitive transport text"), ProviderTimeout),
        (httpx.Response(401), ProviderAuthError),
        (httpx.Response(403), ProviderAuthError),
        (httpx.Response(402), ProviderQuotaExhausted),
        (httpx.Response(400), ProviderBadRequest),
        (httpx.Response(404), ProviderBadRequest),
    ],
)
def test_transport_errors_are_shared_and_retry_at_most_once(
    answer: httpx.Response | Exception, error: type[ProviderError]
) -> None:
    calls = Calls(answer)
    with pytest.raises(error) as raised:
        asyncio.run(calls.provider().generate_itinerary(sample_request()))
    assert len(calls.requests) == (2 if raised.value.retryable else 1)
    assert "sensitive" not in str(raised.value)
    assert raised.value.__cause__ is None
    if error is ProviderRateLimited:
        assert raised.value.retry_after_s == 2
        assert calls.delays == [2]


@pytest.mark.parametrize(
    ("body", "kind"),
    [
        (completion("{"), "malformed_json"),
        (completion("{}"), "schema_violation"),
        (completion(""), "empty"),
        (completion(choices=[]), "empty"),
        (completion(choices=[{"finish_reason": "length"}]), "truncated"),
        (completion(choices=[{"finish_reason": "content_filter"}]), "blocked"),
        (completion(usage={"prompt_tokens": -1}), "schema_violation"),
    ],
)
def test_invalid_output_is_never_blindly_retried(body: dict, kind: str) -> None:
    calls = Calls(httpx.Response(200, json=body))
    with pytest.raises(ProviderInvalidOutput) as raised:
        asyncio.run(calls.provider().generate_itinerary(sample_request()))
    assert raised.value.kind == kind
    assert len(calls.requests) == 1


def test_bad_response_envelope_is_invalid_json() -> None:
    calls = Calls(httpx.Response(200, text="<html>unusable</html>"))
    with pytest.raises(ProviderInvalidOutput, match="malformed_json"):
        asyncio.run(calls.provider().generate_itinerary(sample_request()))
    assert len(calls.requests) == 1


@pytest.mark.parametrize(
    "template",
    [
        "```json\n%s\n```",
        "```\n%s\n```",
        "Here is your plan:\n%s\nEnjoy the trip.",
        "Here is your plan:\n```json\n%s\n```\nEnjoy the trip.",
    ],
)
def test_one_fenced_or_surrounded_json_plan_still_passes_the_original_validator(
    template: str,
) -> None:
    body = completion()
    original = json.loads(body["choices"][0]["message"]["content"])
    body["choices"][0]["message"]["content"] = template % json.dumps(original)
    calls = Calls(httpx.Response(200, json=body))

    result = asyncio.run(calls.provider().generate_itinerary(sample_request()))

    assert result.output == ItineraryOutput.model_validate(original)
    assert len(calls.requests) == 1


@pytest.mark.parametrize("wrapper", ["itinerary", "result"])
def test_one_extra_top_level_wrapper_is_unwrapped_before_strict_validation(wrapper: str) -> None:
    body = completion()
    original = json.loads(body["choices"][0]["message"]["content"])
    body["choices"][0]["message"]["content"] = json.dumps({wrapper: original})
    calls = Calls(httpx.Response(200, json=body))

    result = asyncio.run(calls.provider().generate_itinerary(sample_request()))

    assert result.output == ItineraryOutput.model_validate(original)
    assert len(calls.requests) == 1


def test_numeric_strings_keep_the_existing_validator_coercion_in_a_wrapped_fenced_plan() -> None:
    body = completion()
    output = json.loads(body["choices"][0]["message"]["content"])
    output["days"][0]["day_number"] = "1"
    output["days"][0]["items"][0]["duration_min"] = "60"
    wrapped = json.dumps({"itinerary": output})
    body["choices"][0]["message"]["content"] = f"Your plan:\n```json\n{wrapped}\n```\nEnjoy."
    calls = Calls(httpx.Response(200, json=body))

    result = asyncio.run(calls.provider().generate_itinerary(sample_request()))

    assert result.output.days[0].day_number == 1
    assert result.output.days[0].items[0].duration_min == 60
    assert result.output.unknown_place_ids(sample_request()) == []
    assert len(calls.requests) == 1


@pytest.mark.parametrize("value", ["14", "481", "60.5", "sixty", "60 minutes"])
def test_tolerated_formatting_does_not_relax_numeric_bounds_or_types(value: str) -> None:
    body = completion()
    output = json.loads(body["choices"][0]["message"]["content"])
    output["days"][0]["items"][0]["duration_min"] = value
    wrapped = json.dumps({"itinerary": output})
    body["choices"][0]["message"]["content"] = f"```json\n{wrapped}\n```"
    calls = Calls(httpx.Response(200, json=body))

    with pytest.raises(ProviderInvalidOutput, match=r"days\.0\.items\.0\.duration_min"):
        asyncio.run(calls.provider().generate_itinerary(sample_request()))

    assert len(calls.requests) == 1


@pytest.mark.parametrize("deviation", ["extra_field", "invalid_enum", "missing_field"])
def test_a_wrapped_plan_still_rejects_extra_missing_and_invalid_fields(deviation: str) -> None:
    body = completion()
    output = json.loads(body["choices"][0]["message"]["content"])
    item = output["days"][0]["items"][0]
    if deviation == "extra_field":
        item["cost"] = "12.00"
    elif deviation == "invalid_enum":
        item["slot_type"] = "sightseeing"
    else:
        del item["start_time"]
    body["choices"][0]["message"]["content"] = json.dumps({"itinerary": output})
    calls = Calls(httpx.Response(200, json=body))

    with pytest.raises(ProviderInvalidOutput) as raised:
        asyncio.run(calls.provider().generate_itinerary(sample_request()))

    assert raised.value.kind == "schema_violation"
    assert len(calls.requests) == 1


@pytest.mark.parametrize(
    "deviation", ["multiple_documents", "broken_json", "nested_wrapper", "metadata"]
)
def test_ambiguous_or_malformed_outputs_are_not_guessed_into_valid_plans(deviation: str) -> None:
    body = completion()
    content = body["choices"][0]["message"]["content"]
    output = json.loads(content)
    if deviation == "multiple_documents":
        content = f"{content}\n{content}"
    elif deviation == "broken_json":
        content = f"```json\n{content[:-1]}\n```"
    elif deviation == "nested_wrapper":
        content = json.dumps({"result": {"itinerary": output}})
    else:
        content = json.dumps({"itinerary": output, "metadata": "unexpected"})
    body["choices"][0]["message"]["content"] = content
    calls = Calls(httpx.Response(200, json=body))

    with pytest.raises(ProviderInvalidOutput):
        asyncio.run(calls.provider().generate_itinerary(sample_request()))

    assert len(calls.requests) == 1


def test_schema_failure_names_and_logs_the_trusted_field_and_reason_without_output_values(
    caplog: pytest.LogCaptureFixture,
) -> None:
    body = completion()
    output = json.loads(body["choices"][0]["message"]["content"])
    output["days"][0]["items"][0]["note"] = "private-output-value " * 20
    body["choices"][0]["message"]["content"] = json.dumps(output)
    calls = Calls(httpx.Response(200, json=body))

    with (
        caplog.at_level(logging.WARNING, logger="app.ai.providers.groq"),
        pytest.raises(ProviderInvalidOutput) as raised,
    ):
        asyncio.run(calls.provider().generate_itinerary(sample_request()))

    assert raised.value.kind == "schema_violation"
    assert "days.0.items.0.note: string_too_long" in str(raised.value)
    assert "private-output-value" not in str(raised.value)
    assert raised.value.__cause__ is None
    assert "days.0.items.0.note: string_too_long" in caplog.text
    assert "private-output-value" not in caplog.text
    assert "unit-test-key-not-real" not in caplog.text
    assert not any(record.exc_info for record in caplog.records)


def test_schema_failure_does_not_echo_or_log_an_untrusted_extra_field_name(
    caplog: pytest.LogCaptureFixture,
) -> None:
    body = completion()
    output = json.loads(body["choices"][0]["message"]["content"])
    output["private-field-name"] = "private-output-value"
    body["choices"][0]["message"]["content"] = json.dumps(output)
    calls = Calls(httpx.Response(200, json=body))

    with (
        caplog.at_level(logging.WARNING, logger="app.ai.providers.groq"),
        pytest.raises(ProviderInvalidOutput) as raised,
    ):
        asyncio.run(calls.provider().generate_itinerary(sample_request()))

    assert "<field>: extra_forbidden" in str(raised.value)
    assert "private-field-name" not in str(raised.value)
    assert "private-output-value" not in str(raised.value)
    assert "<field>: extra_forbidden" in caplog.text
    assert "private-field-name" not in caplog.text
    assert "private-output-value" not in caplog.text


def test_all_pydantic_locations_and_types_are_logged_without_prompt_or_output_text(
    caplog: pytest.LogCaptureFixture,
) -> None:
    body = completion()
    output = json.loads(body["choices"][0]["message"]["content"])
    output["days"][0]["day_number"] = 0
    item = output["days"][0]["items"][0]
    item["duration_min"] = "private-invalid-duration"
    item["slot_type"] = "private-invalid-slot"
    item["note"] = "private-output-value " * 20
    output["summary"] = "private-summary"
    body["choices"][0]["message"]["content"] = json.dumps(output)
    calls = Calls(httpx.Response(200, json=body))
    request = sample_request()
    request.preferences.notes_quoted = "private-prompt-text"

    with (
        caplog.at_level(logging.WARNING, logger="app.ai.providers.groq"),
        pytest.raises(ProviderInvalidOutput),
    ):
        asyncio.run(calls.provider().generate_itinerary(request))

    assert "days.0.day_number: greater_than_equal" in caplog.text
    assert "days.0.items.0.duration_min: int_parsing" in caplog.text
    assert "days.0.items.0.slot_type: literal_error" in caplog.text
    assert "days.0.items.0.note: string_too_long" in caplog.text
    assert "private-" not in caplog.text
    assert "unit-test-key-not-real" not in caplog.text
    assert not any(record.exc_info for record in caplog.records)


def test_vendor_invalid_output_logs_only_the_safe_kind(caplog: pytest.LogCaptureFixture) -> None:
    calls = Calls(
        httpx.Response(
            400,
            json={
                "error": {
                    "code": "json_validate_failed",
                    "message": "private-vendor-message",
                    "failed_generation": "private-vendor-output",
                }
            },
        )
    )

    with (
        caplog.at_level(logging.WARNING, logger="app.ai.providers.groq"),
        pytest.raises(ProviderInvalidOutput),
    ):
        asyncio.run(calls.provider().generate_itinerary(sample_request()))

    assert "Groq invalid output: schema_violation" in caplog.text
    assert "private-" not in caplog.text


def test_usage_schema_failure_is_identified_separately_from_itinerary_fields() -> None:
    calls = Calls(httpx.Response(200, json=completion(usage={"prompt_tokens": -1})))

    with pytest.raises(ProviderInvalidOutput, match="input_tokens: greater_than_equal"):
        asyncio.run(calls.provider().generate_itinerary(sample_request()))


def test_retry_after_cannot_outlive_the_allowance() -> None:
    calls = Calls(httpx.Response(429, headers={"retry-after": "120"}))
    with pytest.raises(ProviderRateLimited):
        asyncio.run(calls.provider().generate_itinerary(sample_request()))
    assert len(calls.requests) == 1
    assert calls.delays == []


def test_repair_has_one_attempt_and_a_25_second_timeout() -> None:
    calls = Calls(httpx.Response(503))
    request = sample_request().model_copy(
        update={"repair_context": RepairContext(invalid_output="", findings=[])}
    )
    with pytest.raises(ProviderUnavailable):
        asyncio.run(calls.provider().generate_itinerary(request))
    assert len(calls.requests) == 1
    assert calls.requests[0].extensions["timeout"]["read"] <= 25


def test_repair_retries_a_429_once_after_its_header_within_the_same_allowance() -> None:
    calls = Calls(
        httpx.Response(429, headers={"retry-after": "2.5"}),
        httpx.Response(200, json=completion()),
    )
    request = sample_request().model_copy(
        update={"repair_context": RepairContext(invalid_output="", findings=[])}
    )

    result = asyncio.run(calls.provider().generate_itinerary(request))

    assert result.output.unknown_place_ids(request) == []
    assert calls.delays == [2.5]
    assert len(calls.requests) == 2
    assert calls.requests[1].extensions["timeout"]["read"] == 22.5
    assert calls.requests[0].content == calls.requests[1].content


@pytest.mark.parametrize("retry_after", ["25", "120", "nan", "inf", "-1", "invalid", None])
def test_repair_does_not_wait_without_a_valid_header_that_fits(retry_after: str | None) -> None:
    headers = {"retry-after": retry_after} if retry_after is not None else {}
    calls = Calls(httpx.Response(429, headers=headers))
    request = sample_request().model_copy(
        update={"repair_context": RepairContext(invalid_output="", findings=[])}
    )

    with pytest.raises(ProviderRateLimited):
        asyncio.run(calls.provider().generate_itinerary(request))

    assert calls.delays == []
    assert len(calls.requests) == 1


def test_repair_does_not_retry_a_second_429() -> None:
    calls = Calls(httpx.Response(429, headers={"retry-after": "1"}))
    request = sample_request().model_copy(
        update={"repair_context": RepairContext(invalid_output="", findings=[])}
    )

    with pytest.raises(ProviderRateLimited):
        asyncio.run(calls.provider().generate_itinerary(request))

    assert calls.delays == [1]
    assert len(calls.requests) == 2


@pytest.mark.parametrize(
    ("key", "model"), [("", MODEL), ("fake-not-real", ""), ("", ""), ("<key>", MODEL)]
)
def test_optional_provider_is_off_if_either_setting_is_missing(key: str, model: str) -> None:
    assert factory.get_groq_provider(Settings(groq_api_key=key, groq_model_id=model)) is None


def test_factory_caches_groq_and_keeps_gemini_embeddings() -> None:
    settings = Settings(
        ai_provider="GROQ",
        groq_api_key="fake-not-real",
        groq_model_id=MODEL,
        gemini_embedding_model_id="gemini-embedding-2",
    )
    provider = factory.get_provider(settings)
    assert factory.get_provider(settings) is provider
    assert provider.embedding_model_id == "gemini-embedding-2"
    assert provider.get_model_metadata().provider == "GROQ"
    assert asyncio.run(provider.health_check()).status == "ok"


def test_embedding_delegation_leaves_generation_transport_alone() -> None:
    embeddings = MockProvider("ok", app_env="test")
    provider = GroqProvider(Settings(), embeddings=embeddings)
    result = asyncio.run(provider.embed_texts(["query"], "query"))
    assert result.model_id == embeddings.embedding_model_id


def test_absent_usage_stays_null() -> None:
    result = asyncio.run(
        Calls(httpx.Response(200, json=completion(usage=None)))
        .provider()
        .generate_itinerary(sample_request())
    )
    assert set(result.usage.model_dump().values()) == {None}


def test_missing_direct_provider_settings_fail_without_a_network_call(
    clean_settings_env: pytest.MonkeyPatch,
) -> None:
    assert asyncio.run(GroqProvider(Settings()).health_check()).status == "down"
    with pytest.raises(ProviderAuthError, match="GROQ_API_KEY"):
        asyncio.run(GroqProvider(Settings()).generate_itinerary(sample_request()))
    with pytest.raises(ProviderBadRequest, match="GROQ_MODEL_ID"):
        asyncio.run(
            GroqProvider(Settings(groq_api_key=SecretStr("fake-not-real"))).generate_itinerary(
                sample_request()
            )
        )


def test_deployed_direct_groq_checks_name_only(clean_settings_env: pytest.MonkeyPatch) -> None:
    settings = Settings(
        app_env="production", ai_provider="GROQ", database_url="postgresql://local/test"
    )
    with pytest.raises(ConfigError) as raised:
        check_settings(settings, {})
    assert "GROQ_API_KEY" in str(raised.value)
    assert "GROQ_MODEL_ID" in str(raised.value)
