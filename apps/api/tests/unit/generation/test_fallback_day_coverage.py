"""D-F2: the rule-based planner fills every trip day when the places allow it, spreads scarce
non-food places over the days, and leaves a day empty only when the places truly run out, which
the validator then reports (D-F1)."""

import uuid
from typing import Any

import pytest
from fixtures.ai import FORT, sample_request, sample_request_data
from fixtures.pipeline import Journal

from app.ai.providers.mock import MockProvider
from app.generation import fallback_planner
from app.generation.fallback_planner import plan_rule_based
from app.generation.grouping import group_days
from app.generation.presets import pace_limits
from app.schemas.ai import GenerationRequest


def live_city(counts: dict[str, int], days: int, pace: str = "balanced") -> GenerationRequest:
    """A live-city-like request: SAMPLE places on a small grid, with no price and no hours."""
    categories = [category for category, count in counts.items() for _ in range(count)]
    durations = {"religious": 45, "sight": 60, "museum": 90, "nature": 60, "food": 60}
    shortlist = [
        {
            "place_id": str(uuid.UUID(int=index + 1)),
            "name": f"SAMPLE {category} {index}",
            "category": category,
            "tags": ["sample"],
            "lat": 26.487 + (index % 6) * 0.004,
            "lon": 74.55 + (index // 6) * 0.004,
            "typical_duration_min": durations[category],
            "price_min": None,
            "price_max": None,
            "price_label": "unavailable",
            "hours_summary": "",
            "suitability": {"step_free": None, "child_friendly": None},
        }
        for index, category in enumerate(categories)
    ]
    limits = pace_limits(pace)
    data: dict[str, Any] = sample_request_data()
    data["trip"].update({"end_date": f"2027-01-{11 + days}", "num_days": days})
    data["preferences"].update({"pace": pace, "transport_pref": "walking"})
    data["limits"].update(
        {
            "max_items_per_day": limits.max_items_per_day,
            "max_active_minutes_per_day": limits.max_active_minutes_per_day,
        }
    )
    data.update({"shortlist": shortlist, "must_visit_place_ids": [], "day_hints": []})
    hints = group_days(
        GenerationRequest.model_validate(data).shortlist, [], days, limits.max_items_per_day
    )
    data["day_hints"] = [hint.model_dump(mode="json") for hint in hints]
    return GenerationRequest.model_validate(data)


PUSHKAR = {"religious": 21, "sight": 3, "museum": 1, "nature": 1, "food": 5}


@pytest.mark.parametrize("days", [2, 3])
@pytest.mark.parametrize("pace", ["relaxed", "balanced", "busy"])
def test_every_day_is_filled_on_a_live_city_with_enough_places(days: int, pace: str) -> None:
    request = live_city(PUSHKAR, days, pace)

    output = plan_rule_based(request)

    counts = {day.day_number: len(day.items) for day in output.days}
    assert sorted(counts) == list(range(1, days + 1))
    assert all(count == request.limits.max_items_per_day for count in counts.values())


@pytest.mark.parametrize("days", [2, 3])
def test_scarce_sights_are_spread_so_no_day_is_empty(days: int) -> None:
    # The live failure: food fills most of the shortlist and food is only ever the day's meal.
    request = live_city({"religious": 3, "food": 13}, days)

    output = plan_rule_based(request)

    assert [day.day_number for day in output.days] == list(range(1, days + 1))
    for day in output.days:
        assert [item.slot_type for item in day.items].count("meal") == 1


def test_a_day_with_only_food_left_still_gets_its_lunch() -> None:
    request = live_city({"religious": 1, "food": 4}, 2)

    output = plan_rule_based(request)

    assert [day.day_number for day in output.days] == [1, 2]
    assert [item.slot_type for item in output.days[1].items] == ["meal"]


@pytest.mark.parametrize("days", [2, 3])
def test_places_that_cannot_fit_do_not_use_up_the_other_days_share(days: int) -> None:
    request = live_city({"religious": 26}, days)
    request = request.model_copy(
        update={
            "shortlist": [
                place if index < days else place.model_copy(update={"typical_duration_min": 900})
                for index, place in enumerate(request.shortlist)
            ]
        }
    )

    output = plan_rule_based(request)

    assert [day.day_number for day in output.days] == list(range(1, days + 1))
    assert all(len(day.items) == 1 for day in output.days)


@pytest.mark.parametrize(
    "counts",
    [{"religious": 1, "food": 1}, {"religious": 2, "food": 1}, {"religious": 1, "food": 2}],
)
def test_scarce_food_and_sights_fill_as_many_days_as_possible(counts: dict[str, int]) -> None:
    request = live_city(counts, 3)

    output = plan_rule_based(request)

    assert [day.day_number for day in output.days] == list(range(1, sum(counts.values()) + 1))
    assert all(len(day.items) == 1 for day in output.days)


def test_places_that_run_out_fill_the_first_days_and_the_rest_is_reported(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    request = sample_request()
    tiny = request.model_copy(
        update={
            "shortlist": [p for p in request.shortlist if str(p.place_id) == FORT],
            "day_hints": [],
        }
    )
    journal = Journal(monkeypatch, tiny)
    journal.model_id = fallback_planner.MODEL_ID

    journal.run(MockProvider("ok", app_env="test"))

    assert journal.fell_back(None)
    assert journal.saved_ids() == {FORT}
    [missing] = [f for f in journal.findings if f.message == "Day 2 has no activities."]
    assert (missing.day_number, missing.severity) == (2, "error")
