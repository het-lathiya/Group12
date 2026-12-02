"""IMD-229: live destinations reserve shortlist slots for notable places, and the interest
"museum" matches history sights. Curated ranking is unchanged (golden order from main).

The live city is SAMPLE data: 200 places, a palace with a website and an address, a fort and a
lake named in the stored Wikivoyage See/Do text, 40 minor sights, 100 minor temples and 57 food
places near the centre. No database or network.
"""

import uuid
from decimal import Decimal
from typing import Any

from fixtures.ai import sample_request_data
from test_ranking import AREA, Fake, fake, sample_candidates

from app.ai import limits
from app.generation import ranking
from app.generation.fallback_planner import plan_rule_based
from app.generation.grouping import group_days
from app.livedata.normalise import name_key, name_mentioned
from app.rag import live_guides
from app.schemas.ai import GenerationRequest
from app.trips import preference_mapping as pm

CENTRE = (Decimal("53.9"), Decimal("2.2"))
FAR = Decimal("0.04")  # about 4.4 km: well inside the box but below the near places on distance
GUIDE = (
    "Sajjangarh Fort (SAMPLE) looks over the city from its hill.\n\n"
    "Take a boat on Fateh Sagar Lake (SAMPLE) at sunset."
)


def _live(name: str, category: str, tags: list[str], n: int, **extra: Any) -> Fake:
    lat, lon = CENTRE
    values = {
        "id": uuid.UUID(int=n),
        "name": name,
        "category": category,
        "tags": tags,
        "lat": lat + Decimal(n % 7) / 10_000,
        "lon": lon + Decimal(n % 5) / 10_000,
        "website_url": None,
        "address": None,
    }
    return fake(**(values | extra))


def live_city() -> tuple[list[Fake], dict[str, Fake]]:
    lat, lon = CENTRE
    history = ["history", "architecture"]
    palace = _live(
        "City Palace (SAMPLE)",
        "sight",
        history,
        1,
        lat=lat + FAR,
        lon=lon,
        website_url="https://palace.example",
        address="1 Palace Road",
    )
    fort = _live("Sajjangarh Fort (SAMPLE)", "sight", history, 2, lat=lat - FAR, lon=lon)
    lake = _live(
        "Fateh Sagar Lake (SAMPLE)",
        "nature",
        ["outdoor", "water", "views"],
        3,
        lat=lat,
        lon=lon + FAR,
    )
    sights = [_live(f"Chhatri {n} (SAMPLE)", "sight", history, 10 + n) for n in range(40)]
    temples = [
        _live(
            f"Temple {n} (SAMPLE)",
            "religious",
            ["architecture", "quiet"],
            100 + n,
            address="Old City" if n % 2 else None,
        )
        for n in range(100)
    ]
    food = [_live(f"Cafe {n} (SAMPLE)", "food", ["lunch"], 300 + n) for n in range(57)]
    places = [palace, fort, lake, *sights, *temples, *food]
    assert len(places) == 200
    return places, {"palace": palace, "fort": fort, "lake": lake}


def notability(candidates: list[Fake]) -> dict[object, int]:
    key = name_key(GUIDE)
    return {
        c.place.id: ranking.live_notability(c.place.name, c.place.website_url, c.place.address, key)
        for c in candidates
    }


def live_context(
    candidates: list[Fake], *, live: bool = True, days: int = 3
) -> ranking.RankingContext:
    return ranking.build_context(
        candidates,
        pm.map_preferences(pm.Preferences(interests=["nature", "museum"]), pm.TripFacts()),
        AREA,
        num_days=days,
        meal_slots_per_day=1,
        activity_budget=None,
        notability=notability(candidates) if live else None,
    )


def shortlist(candidates: list[Fake], **kwargs: Any) -> list[Fake]:
    ctx = live_context(candidates, **kwargs)
    return [entry.candidate for entry in ranking.rank_shortlist(candidates, ctx).entries]


def request_for(entries: list[Fake]) -> GenerationRequest:
    data = sample_request_data()
    data["trip"].update({"end_date": "2027-01-14", "num_days": 3})
    data["must_visit_place_ids"] = []
    data["preferences"]["interests"] = ["nature", "museum"]
    template = data["shortlist"][0]
    data["shortlist"] = [
        {
            **template,
            "place_id": str(c.place.id),
            "name": c.place.name,
            "category": c.place.category,
            "tags": c.place.tags,
            "lat": float(c.place.lat),
            "lon": float(c.place.lon),
            "typical_duration_min": c.place.typical_duration_min,
        }
        for c in entries
    ]
    data["day_hints"] = []
    request = GenerationRequest.model_validate(data)
    hints = group_days(request.shortlist, [], 3, request.limits.max_items_per_day)
    return request.model_copy(update={"day_hints": hints})


def test_imd229_notability_from_stored_data() -> None:
    key = name_key(GUIDE)
    assert ranking.live_notability("Sajjangarh Fort (SAMPLE)", None, None, key) == 3
    assert ranking.live_notability("City Palace", "https://x.example", "1 Road", key) == 2
    assert ranking.live_notability("Temple 1", None, "Old City", key) == 1
    # A short name or a name inside a longer word is not a mention.
    assert ranking.live_notability("Lake", None, None, name_key("Fateh Sagar Lake")) == 0
    assert ranking.live_notability("Fateh Sagar", None, None, name_key("Fateh Sagarpur")) == 0


def test_imd229_landmarks_and_the_lake_make_the_live_shortlist() -> None:
    places, landmarks = live_city()
    without = shortlist(places, live=False)
    without_ids = {c.place.id for c in without}
    # The palace and the fort come in only by the reservation; the lake also by its interest.
    assert landmarks["palace"].place.id not in without_ids
    assert landmarks["fort"].place.id not in without_ids
    assert landmarks["lake"].place.id in without_ids

    chosen = shortlist(places)
    k = min(2 * 3, 8)
    # Most notable first (fort and lake 3, ties in rank order), then the palace (2).
    assert {c.place.id for c in chosen[:2]} == {
        landmarks["fort"].place.id,
        landmarks["lake"].place.id,
    }
    assert chosen[2] == landmarks["palace"]
    assert all(c.place.category == "religious" for c in chosen[3:k])  # address-only, score 1
    non_food = [c for c in chosen if c.place.category != "food"]
    assert len(non_food) <= ranking.shortlist_size(3)
    assert sum(c.place.category == "food" for c in chosen) >= 3  # meal slots still covered


def test_imd229_museum_interest_matches_history_sights_only_for_live() -> None:
    places, landmarks = live_city()
    palace = landmarks["palace"]
    assert ranking.score(palace, live_context(places)).interest == 0.5
    assert ranking.score(palace, live_context(places, live=False)).interest == 0
    assert ranking.score(landmarks["lake"], live_context(places)).interest == 0.5


def test_imd229_input_limit_trimming_keeps_the_reserved_places() -> None:
    places, landmarks = live_city()
    request = request_for(shortlist(places))
    target = limits.estimate_tokens(
        request.model_copy(update={"shortlist": request.shortlist[:9], "day_hints": []})
    )
    trimmed, removed = limits.enforce_input_limit(request, target)
    kept = {p.place_id for p in trimmed.shortlist}
    assert removed > 0
    assert {c.place.id for c in landmarks.values()} <= kept


def test_imd229_rule_based_plan_includes_the_landmarks() -> None:
    places, landmarks = live_city()
    plan = plan_rule_based(request_for(shortlist(places)))
    planned = {str(item.place_id) for day in plan.days for item in day.items}
    assert {str(c.place.id) for c in landmarks.values()} <= planned


def test_imd229_curated_shortlist_unchanged_golden() -> None:
    candidates = sample_candidates()
    mapped = pm.map_preferences(pm.Preferences(interests=["sight", "food"]), pm.TripFacts())
    ctx = ranking.build_context(
        candidates, mapped, AREA, num_days=3, meal_slots_per_day=1, activity_budget=None
    )
    refs = [e.candidate.place.ref for e in ranking.rank_shortlist(candidates, ctx).entries]
    # The order on main before IMD-229.
    assert refs == [
        f"sample-{n:03d}"
        for n in (
            *(16, 15, 13, 17, 14, 18, 4, 3, 2, 1, 12, 24),
            *(25, 23, 19, 26, 28, 11, 21, 22, 27, 6, 5, 10),
        )
    ]
    museum_ctx = ranking.build_context(
        candidates,
        pm.map_preferences(pm.Preferences(interests=["museum"]), pm.TripFacts()),
        AREA,
        num_days=1,
        meal_slots_per_day=1,
        activity_budget=None,
    )
    refs = [e.candidate.place.ref for e in ranking.rank_shortlist(candidates, museum_ctx).entries]
    assert refs == [f"sample-{n:03d}" for n in (6, 5, 7, 8, 16, 15, 13, 17, 14, 18, 12, 24)]
    assert ctx.notability is None


# IMD-229 completion (RUN-136): stored OSM wikidata/wikipedia links and the raw guide mention.


def linked_city() -> tuple[list[Fake], dict[str, Fake]]:
    """The same 200 places, but the palace and the fort are named in no stored guide text: they
    have only their OSM wikidata and wikipedia links (and no website or address)."""
    places, landmarks = live_city()
    for name in ("palace", "fort"):
        place = landmarks[name].place
        place.website_url = place.address = None
        place.name = place.name.replace("(SAMPLE)", "Liveton (SAMPLE)")
        place.osm_wikidata = f"Q{9_200_000 + int(place.id)}"
        place.osm_wikipedia = f"en:{place.name}"
    return places, landmarks


def linked_notability(candidates: list[Fake]) -> dict[object, int]:
    key = name_key("Take a boat on Fateh Sagar Lake (SAMPLE) at sunset.")
    return {
        c.place.id: ranking.live_notability(
            c.place.name,
            c.place.website_url,
            c.place.address,
            key,
            wikidata=getattr(c.place, "osm_wikidata", None),
            wikipedia=getattr(c.place, "osm_wikipedia", None),
            guide_mentioned=getattr(c.place, "guide_mentioned", None),
        )
        for c in candidates
    }


def test_imd229_notability_counts_wikidata_and_wikipedia() -> None:
    assert ranking.live_notability("A place", None, None, "", wikidata="Q1") == 3
    assert ranking.live_notability("A place", None, None, "", wikipedia="en:A") == 2
    assert (
        ranking.live_notability(
            "A place", "https://a.example", "1 Road", "", wikidata="Q1", wikipedia="en:A"
        )
        == 7
    )
    assert ranking.live_notability("Short", None, None, "", guide_mentioned=True) == 3


def test_imd229_linked_landmarks_not_in_the_guide_get_reserved_slots() -> None:
    places, landmarks = linked_city()
    ctx = ranking.build_context(
        places,
        pm.map_preferences(pm.Preferences(interests=["nature", "museum"]), pm.TripFacts()),
        AREA,
        num_days=3,
        meal_slots_per_day=1,
        activity_budget=None,
        notability=linked_notability(places),
    )
    chosen = [entry.candidate for entry in ranking.rank_shortlist(places, ctx).entries]
    assert chosen[:2] == [landmarks["palace"], landmarks["fort"]] or chosen[:2] == [
        landmarks["fort"],
        landmarks["palace"],
    ]  # 5 points each, ties in rank order
    assert chosen[2] == landmarks["lake"]  # guide mention, 3 points
    k = min(2 * 3, 8)
    assert {c.place.id for c in landmarks.values()} <= {c.place.id for c in chosen[:k]}


def test_imd229_listing_paragraph_with_price_and_hours_is_a_name_match() -> None:
    listing = "City Palace (SAMPLE), Palace Road. ₹300 for adults. Open 9AM\u20135PM daily."
    assert live_guides.flagged(listing)  # dropped from the embedded guide text ...
    assert name_mentioned("City Palace (SAMPLE)", name_key(listing))  # ... yet a mention
    assert not name_mentioned("Monsoon Palace (SAMPLE)", name_key(listing))
