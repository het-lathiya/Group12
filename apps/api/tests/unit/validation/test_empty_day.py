"""D-F1: a trip day with no item is an error that gets the one repair call, and a plan that still
leaves a day empty is saved with a visible "Day N has no activities" finding, never silently."""

import json
from datetime import date
from pathlib import Path
from typing import Any

import httpx
import pytest
from fixtures.ai import FORT, MARKET, THALI, sample_request
from fixtures.groq import Calls, completion
from fixtures.pipeline import Journal

from app.ai.providers.gemini import GeminiProvider
from app.ai.providers.mock import MockProvider
from app.core.config import Settings
from app.generation.schedule import PlannedDay, PlannedItem
from app.schemas.ai import GenerationRequest, ItineraryOutput
from app.validation import rules
from app.validation.validator import validate


def output(*days: tuple[int, list[str]]) -> ItineraryOutput:
    return ItineraryOutput.model_validate(
        {
            "days": [
                {
                    "day_number": number,
                    "theme": "",
                    "items": [
                        {
                            "place_id": place,
                            "start_time": f"{9 + 2 * index:02d}:00",
                            "duration_min": 60,
                            "slot_type": "activity",
                            "note": "",
                        }
                        for index, place in enumerate(places)
                    ],
                }
                for number, places in days
            ],
            "summary": None,
            "assumptions": [],
        }
    )


class Answers(MockProvider):
    """Returns the given answers in turn, the last one again for any further call."""

    def __init__(self, *answers: ItineraryOutput) -> None:
        super().__init__("ok", app_env="test")
        self.answers = list(answers)
        self.calls: list[GenerationRequest] = []

    async def generate_itinerary(self, request: GenerationRequest) -> Any:
        self.calls.append(request)
        result = await super().generate_itinerary(request)
        answer = self.answers[min(len(self.calls), len(self.answers)) - 1]
        return result.model_copy(update={"output": answer})


def empty_day_findings(findings: list[rules.Finding]) -> list[rules.Finding]:
    return [f for f in findings if f.message.endswith("has no activities.")]


def test_the_rule_flags_each_required_day_without_an_item() -> None:
    plan = [
        PlannedDay(1, "", [PlannedItem(FORT, "activity", "09:00", 60, "")]),
        PlannedDay(3, "", []),
    ]
    ctx = rules.ValidationContext(
        start_date=date(2027, 1, 12),
        end_date=date(2027, 1, 14),
        places={FORT: "Fort"},
        required_days=frozenset({1, 2, 3}),
    )

    found = rules.empty_day(plan, ctx)

    assert [(f.day_number, f.severity, f.item_ref, f.message) for f in found] == [
        (2, "error", None, "Day 2 has no activities."),
        (3, "error", None, "Day 3 has no activities."),
    ]
    assert found == empty_day_findings(validate(plan, ctx))
    assert all(f.suggested_fix == rules.EMPTY_DAY_FIX for f in found)


def test_the_rule_is_off_without_required_days() -> None:
    ctx = rules.ValidationContext(start_date=date(2027, 1, 12), end_date=date(2027, 1, 13))

    assert rules.empty_day([], ctx) == []


def test_a_model_answer_missing_day_2_gets_the_repair_call(monkeypatch: pytest.MonkeyPatch) -> None:
    journal = Journal(monkeypatch, sample_request())
    provider = Answers(output((1, [FORT, THALI])), output((1, [FORT, THALI]), (2, [MARKET])))

    journal.run(provider)

    assert len(provider.calls) == 2
    context = provider.calls[1].repair_context
    assert context is not None
    assert [f.message for f in empty_day_findings(context.findings)] == ["Day 2 has no activities."]
    assert journal.completed["outcome"] == "model_repaired"
    assert empty_day_findings(journal.findings) == []
    assert journal.saved_ids() == {FORT, THALI, MARKET}


def test_a_repair_that_still_misses_a_day_is_saved_with_the_finding(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    journal = Journal(monkeypatch, sample_request())
    provider = Answers(output((2, [FORT, THALI])))  # the Groq case of the live test: no day 1

    journal.run(provider)

    assert len(provider.calls) == 2  # one repair call, then saved: the plan is still usable
    assert journal.completed["outcome"] == "model_repaired"
    [missing] = empty_day_findings(journal.findings)
    assert (missing.day_number, missing.severity) == (1, "error")
    assert journal.completed["validation_summary"]["errors"] >= 1


def test_a_complete_plan_has_no_empty_day_finding(monkeypatch: pytest.MonkeyPatch) -> None:
    journal = Journal(monkeypatch, sample_request())
    provider = Answers(output((1, [FORT, THALI]), (2, [MARKET])))

    journal.run(provider)

    assert len(provider.calls) == 1
    assert empty_day_findings(journal.findings) == []


@pytest.mark.parametrize("provider_name", ["GEMINI", "GROQ"])
@pytest.mark.parametrize("case", ["complete", "repaired", "unresolved"])
def test_each_provider_checks_day_coverage_with_one_bounded_repair(
    monkeypatch: pytest.MonkeyPatch, provider_name: str, case: str
) -> None:
    complete = output((1, [FORT, THALI]), (2, [MARKET]))
    missing = output((1, [FORT, THALI]))
    answers = (
        [complete] if case == "complete" else [missing, complete if case == "repaired" else missing]
    )
    responses = []
    for answer in answers:
        if provider_name == "GEMINI":
            path = (
                Path(__file__).resolve().parents[2] / "fixtures/provider_recordings/gemini/ok.json"
            )
            recording = json.loads(path.read_text())
            recording["body"]["steps"][0]["content"][0]["text"] = answer.model_dump_json()
            body = recording["body"]
        else:
            body = completion(answer.model_dump_json())
        responses.append(httpx.Response(200, json=body))
    calls = Calls(*responses)
    provider = (
        GeminiProvider(
            Settings(gemini_api_key="unit-test-key-not-real", gemini_model_id="gemini-primary"),
            http_client=httpx.AsyncClient(transport=httpx.MockTransport(calls)),
            clock=lambda: calls.now,
            sleep=calls.sleep,
        )
        if provider_name == "GEMINI"
        else calls.provider()
    )
    journal = Journal(monkeypatch, sample_request())

    journal.run(provider)

    assert len(calls.requests) == (1 if case == "complete" else 2)
    assert journal.completed["repair_attempts"] == (0 if case == "complete" else 1)
    assert journal.completed["outcome"] == ("model" if case == "complete" else "model_repaired")
    assert [f.message for f in empty_day_findings(journal.findings)] == (
        ["Day 2 has no activities."] if case == "unresolved" else []
    )
    if case != "complete":
        assert "Day 2 has no activities." in calls.requests[1].content.decode()
