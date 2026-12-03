"""API-33 and API-34 (§6.6.6; FR-071, FR-072, FR-076, IMD-05): the trip's costs, computed on read.

API-34 writes budget_settings only; itinerary_warnings and plan_revision are left as they are.

The engine runs in ``itinerary.service.cost_summary``, which API-24's totals share. This module
turns its minor units into the declared ``CostSummaryOut``.
"""

import dataclasses
import logging
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Final
from uuid import NAMESPACE_URL, UUID, uuid5
from zoneinfo import ZoneInfo

from sqlalchemy.ext.asyncio import AsyncSession

from app.budget import engine, repository
from app.budget.schemas import (
    AmountRange,
    BudgetSettingsOut,
    BudgetSettingsPatch,
    BudgetStatus,
    CategoryCostLine,
    Contingency,
    CostSummaryOut,
    DayCostLine,
    IntercityChoiceIn,
    IntercityChoiceOut,
    PerTraveller,
    TransportOption,
    TransportSearchOut,
)
from app.core.config import get_settings
from app.core.errors import Conflict, ServiceUnavailable, ValidationFailed
from app.core.flags import is_enabled
from app.db.models import BudgetSettings
from app.itinerary import service as itinerary_service
from app.livedata.providers.base import LiveDataError, LiveDataRateLimited
from app.livedata.providers.yaanmitra import (
    ATTRIBUTION,
    MAX_PASSENGERS,
    FareOption,
    FareRoute,
    YaanmitraFares,
    YaanPlace,
)
from app.schemas.common import ErrorDetail
from app.trips import service as trips_service
from app.trips.schemas import TripOut
from app.validation.schemas import Finding

logger = logging.getLogger(__name__)
BUDGET_ALERTS: Final = frozenset({"BUDGET_NEAR", "BUDGET_EXCEEDED"})


def _alert(trip_id: UUID, alert: engine.Alert) -> Finding:
    """Alerts are not stored, so the ID is derived: the same alert keeps the same ID."""
    return Finding(
        id=uuid5(NAMESPACE_URL, f"{trip_id}/{alert.code}"),
        code=alert.code,
        severity=alert.severity,
        message=alert.message,
        day_number=None,
        item_id=None,
        place_id=None,
        suggested_fix=None,
    )


async def get_costs(session: AsyncSession, user_id: UUID, trip_id: UUID) -> CostSummaryOut:
    trip = await trips_service.get_trip(session, user_id, trip_id)
    settings = await repository.get_settings(session, trip_id)
    summary, pct = await itinerary_service.cost_summary(session, trip)
    money = engine.from_minor
    alerts_on = is_enabled(get_settings(), "budget_alerts")
    stored_pct = settings.contingency_pct if settings else itinerary_service.DEFAULT_CONTINGENCY_PCT
    return CostSummaryOut(
        currency=itinerary_service.trip_currency(trip),
        estimate=AmountRange(min=money(summary.estimate_lo), max=money(summary.estimate_hi)),
        contingency=Contingency(pct=pct, amount=money(summary.contingency)),
        planning_total=money(summary.planning_total),
        per_traveller=PerTraveller(
            travellers=summary.travellers,
            largest_share=money(summary.largest_share),
            label="average",
        ),
        budget=BudgetStatus(
            amount=trip.budget.amount if trip.budget else None,
            status=summary.status,
            ratio_pct=summary.ratio_pct,
            excess=None if summary.excess is None else money(summary.excess),
        ),
        by_day=[
            DayCostLine(
                day_number=line.day_number,
                min=money(line.lo),
                max=money(line.hi),
                contingency_share=money(line.contingency_share),
            )
            for line in summary.by_day
        ],
        by_category=[
            CategoryCostLine(
                category=line.category, min=money(line.lo), max=money(line.hi), label=line.label
            )
            for line in summary.by_category
        ],
        alerts=[
            _alert(trip_id, alert)
            for alert in summary.alerts
            if alerts_on and alert.code in BUDGET_ALERTS
        ],
        complete=summary.complete,
        incomplete_items=summary.incomplete_items,
        settings=BudgetSettingsOut(
            transport_allowance_per_day=settings.transport_allowance_per_day if settings else None,
            stay_budget_per_night=settings.stay_budget_per_night if settings else None,
            contingency_pct=int(stored_pct),
            intercity=_choice_out(settings),
        ),
    )


async def update_budget_settings(
    session: AsyncSession, user_id: UUID, trip_id: UUID, body: BudgetSettingsPatch
) -> CostSummaryOut:
    """API-34: save the fields sent (an allowance sent as null is cleared), return the costs."""
    trip = await trips_service.get_trip(session, user_id, trip_id)  # 404 for another user's
    if trip.status == "archived":
        raise Conflict("This trip is archived. Restore it before changing it.")
    values = {name: getattr(body, name) for name in body.model_fields_set}  # Decimals, not strings
    if values.get("contingency_pct", 0) is None:
        del values["contingency_pct"]  # the column has no "not set": null leaves it unchanged
    if "contingency_pct" in values and not is_enabled(get_settings(), "contingency"):
        raise ValidationFailed(
            details=[ErrorDetail(field="contingency_pct", message="The contingency buffer is off.")]
        )
    await repository.save_settings(session, trip_id, values)
    return await get_costs(session, user_id, trip_id)


# ---------- Intercity fares (RUN-146; Yaanmitra) ----------

FARES_DOWN: Final = "Intercity fares are unavailable right now. Please try again later."
MODE_NAMES: Final = {
    "flight": "Flight",
    "train": "Train",
    "bus": "Bus",
    "cab": "Outstation cab",
    "selfdrive": "Self-drive car",
    "bike": "Bike",
    "rideshare": "Rideshare",
    "mixed": "Mixed",
}
INDIA: Final = ZoneInfo("Asia/Kolkata")


def _invalid(field: str, message: str) -> ValidationFailed:
    return ValidationFailed(details=[ErrorDetail(field=field, message=message)])


def _choice_out(settings: BudgetSettings | None) -> IntercityChoiceOut | None:
    if settings is None or settings.intercity_amount is None:
        return None
    return IntercityChoiceOut.model_validate(
        {
            "origin": settings.intercity_origin,
            "amount": settings.intercity_amount,
            "fare": settings.intercity_fare,
            "summary": settings.intercity_summary,
            "read_at": settings.intercity_read_at,
        }
    )


async def _route(
    trip: TripOut, origin: str, day: date | None, finder: YaanmitraFares
) -> tuple[FareRoute | None, YaanPlace, YaanPlace, date, int]:
    """Validate the question, resolve both cities and ask Yaanmitra (its answer may be kept)."""
    passengers = trip.adults + trip.children
    if passengers > MAX_PASSENGERS:
        raise _invalid("origin", f"Fares can be compared for at most {MAX_PASSENGERS} travellers.")
    day = day or trip.start_date
    if day < datetime.now(INDIA).date():
        raise _invalid("date", "The travel date is in the past.")
    try:
        start = await finder.find_place(origin)
        if start is None:
            raise _invalid("origin", "We could not find that city. Try its name or station code.")
        end = await finder.find_place(trip.destination.name)
        if end is None:
            raise _invalid("origin", "Intercity fares are not available for this destination.")
        if start.id == end.id:
            raise _invalid("origin", "The starting city is the destination itself.")
        return await finder.route(start.id, end.id, day, passengers), start, end, day, passengers
    except LiveDataRateLimited as exc:
        logger.warning("intercity fares rate limited retry_after_s=%d", int(exc.retry_after_s))
        raise ServiceUnavailable(FARES_DOWN, retry_after_s=max(1, int(exc.retry_after_s))) from None
    except LiveDataError as exc:
        logger.warning("intercity fares unavailable error=%s", exc)
        raise ServiceUnavailable(FARES_DOWN) from None


def _option_out(option_id: str, option: FareOption) -> TransportOption:
    return TransportOption.model_validate(
        {**dataclasses.asdict(option), "option_id": option_id, "price": Decimal(option.price)}
    )


async def search_transport(
    session: AsyncSession,
    user_id: UUID,
    trip_id: UUID,
    origin: str,
    day: date | None,
    finder: YaanmitraFares,
) -> TransportSearchOut:
    """Every way from ``origin`` to the trip's destination, with Yaanmitra's fare labels."""
    trip = await trips_service.get_trip(session, user_id, trip_id)  # 404 for another user's
    route, start, end, day, passengers = await _route(trip, origin, day, finder)
    chosen = _choice_out(await repository.get_settings(session, trip_id))
    places = {
        "origin": dataclasses.asdict(start),
        "destination": dataclasses.asdict(end),
        "date": day,
        "passengers": passengers,
        "attribution": ATTRIBUTION,
        "chosen": chosen,
    }
    if route is None:
        return TransportSearchOut.model_validate(
            {
                **places,
                "data": "none",
                "read_at": None,
                "retrieved_at": datetime.now(UTC),
                "modes": [],
                "notes": ["Yaanmitra has no route between these two places."],
            }
        )
    return TransportSearchOut.model_validate(
        {
            **places,
            "data": route.data,
            "read_at": route.read_at,
            "retrieved_at": route.fetched_at,
            "modes": [
                {
                    "mode": group.mode,
                    "count": group.count,
                    "options": [
                        _option_out(f"{group.mode}:{index}", option)
                        for index, option in enumerate(group.options)
                    ],
                }
                for group in route.modes
            ],
            "notes": route.notes,
        }
    )


async def choose_transport(
    session: AsyncSession,
    user_id: UUID,
    trip_id: UUID,
    body: IntercityChoiceIn,
    finder: YaanmitraFares,
) -> CostSummaryOut:
    """Count one fare in the budget. The fare is read again from Yaanmitra (or the kept answer),
    never taken from the request, so the stored amount and label are the source's."""
    trip = await trips_service.get_trip(session, user_id, trip_id)
    if trip.status == "archived":
        raise Conflict("This trip is archived. Restore it before changing it.")
    route, start, _, _, passengers = await _route(trip, body.origin, body.date, finder)
    mode, _, index = body.option_id.partition(":")
    group = next((g for g in route.modes if g.mode == mode), None) if route else None
    if route is None or group is None or int(index) >= len(group.options):
        raise _invalid("option_id", "That fare is no longer listed. Search again.")
    option = group.options[int(index)]
    travellers = f"{passengers} traveller{'s' if passengers > 1 else ''}"
    per = "per vehicle" if option.price_per == "vehicle" else travellers
    source = option.source_name or "an unnamed site"
    summary = f"{MODE_NAMES.get(option.mode, option.mode)} · {option.title} · {start.name} · "
    summary += f"one way, {per} · from {source} via Yaanmitra"
    await repository.save_settings(
        session,
        trip_id,
        {
            "intercity_origin": start.id,
            "intercity_amount": Decimal(option.price),
            "intercity_fare": option.fare,
            "intercity_summary": summary,
            "intercity_read_at": option.read_at or route.read_at,
        },
    )
    return await get_costs(session, user_id, trip_id)


async def clear_transport(session: AsyncSession, user_id: UUID, trip_id: UUID) -> CostSummaryOut:
    trip = await trips_service.get_trip(session, user_id, trip_id)
    if trip.status == "archived":
        raise Conflict("This trip is archived. Restore it before changing it.")
    fields = ("origin", "amount", "fare", "summary", "read_at")
    await repository.save_settings(session, trip_id, {f"intercity_{f}": None for f in fields})
    return await get_costs(session, user_id, trip_id)
