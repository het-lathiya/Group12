"""Replay RUN-117B's SAMPLE live completion without credentials or network calls."""

import asyncio
import json
from pathlib import Path

import httpx
import pytest
from fixtures.groq import Calls

from app.ai.errors import ProviderInvalidOutput
from app.evaluation.run import score_case
from app.schemas.ai import GroundedGenerationRequest, GroundedItineraryOutput, RepairContext
from app.validation.output_check import apply_limits, check_output

RECORDING = (
    Path(__file__).resolve().parents[1]
    / "fixtures/provider_recordings/groq/live_io2_2026_11_30.json"
)


def test_recorded_live_completion_parses_and_uses_only_the_sample_references() -> None:
    recording = json.loads(RECORDING.read_text())
    request = GroundedGenerationRequest.model_validate(recording["request"])
    calls = Calls(httpx.Response(recording["http_status"], json=recording["body"]))

    result = asyncio.run(calls.provider().generate_itinerary(request))

    assert isinstance(result.output, GroundedItineraryOutput)
    assert len(result.output.days) == 2
    assert sum(len(day.items) for day in result.output.days) == 6
    checked = check_output(
        apply_limits(result.output, trip_days=2, max_items_per_day=5),
        request.shortlist_ids(),
        request.trip.num_days,
        request.passage_ids(),
        {str(place.place_id) for place in request.shortlist if place.category == "food"},
    )
    assert checked.usable
    assert checked.invalid_ids == 0
    assert checked.unknown_source_ids == 0
    assert checked.rejected_items == 3
    assert sum(len(day.items) for day in checked.output.days) == 3
    assert len(calls.requests) == 1
    body = json.loads(calls.requests[0].content)
    assert body["response_format"]["json_schema"]["strict"] is True


def test_recorded_live_completion_is_usable_in_the_existing_offline_evaluation() -> None:
    recording = json.loads(RECORDING.read_text())
    request = {
        key: value
        for key, value in recording["request"].items()
        if key not in {"context_passages", "retrieval"}
    } | {"input_schema_version": "gr-1"}
    calls = Calls(httpx.Response(recording["http_status"], json=recording["body"]))

    score, _ = asyncio.run(
        score_case(
            calls.provider(),
            {"id": "sample-groq-live", "category": "recorded", "request": request},
            0,
        )
    )

    assert score["error"] is None
    assert score["schema_valid"]
    assert score["usable"]
    assert score["place_ids_valid"]
    assert not score["no_duplicate_places"]
    assert score["duplicate_places"] == 3
    assert len(calls.requests) == 1


def test_recorded_vendor_failure_and_a_rate_limited_repair_recover_inside_one_repair() -> None:
    good = json.loads(RECORDING.read_text())
    bad = json.loads(RECORDING.with_name("live_invalid_json_2026_11_30.json").read_text())
    failed_text = bad["body"]["error"]["failed_generation"]
    with pytest.raises(json.JSONDecodeError) as malformed:
        json.loads(failed_text)
    assert malformed.value.pos == 557
    assert malformed.value.msg == "Expecting ',' delimiter"

    calls = Calls(
        httpx.Response(bad["http_status"], json=bad["body"]),
        # Scripted 429: RUN-111b records its status but no raw rate-limit headers.
        httpx.Response(429, headers={"retry-after": "2.5"}),
        httpx.Response(good["http_status"], json=good["body"]),
    )
    request = GroundedGenerationRequest.model_validate(good["request"])
    provider = calls.provider()

    async def generate_then_repair() -> GroundedItineraryOutput:
        with pytest.raises(ProviderInvalidOutput) as failure:
            await provider.generate_itinerary(request)
        assert failure.value.kind == "schema_violation"
        repaired = await provider.generate_itinerary(
            request.model_copy(
                update={"repair_context": RepairContext(invalid_output="", findings=[])}
            )
        )
        assert isinstance(repaired.output, GroundedItineraryOutput)
        return repaired.output

    output = asyncio.run(generate_then_repair())

    checked = check_output(
        output, request.shortlist_ids(), request.trip.num_days, request.passage_ids()
    )
    assert checked.usable
    assert checked.invalid_ids == 0
    assert checked.unknown_source_ids == 0
    assert (
        len(calls.requests) == 3
    )  # One rejected generation, two transport attempts for one repair.
    assert calls.delays == [2.5]
    assert calls.requests[2].extensions["timeout"]["read"] == 22.5
    assert calls.requests[1].content == calls.requests[2].content
