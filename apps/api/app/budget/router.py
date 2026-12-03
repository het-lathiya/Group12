"""Cost routes API-33 and API-34 (specification §6.6.6; FR-071 to FR-075), and the intercity fare
routes of RUN-146 (Yaanmitra).

API-33 is built by IMP-308, API-34 by IMP-411.
"""

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.auth.deps import CurrentUser, DbSession
from app.budget import service
from app.budget.schemas import (
    BudgetSettingsPatch,
    CostSummaryOut,
    IntercityChoiceIn,
    TransportSearchOut,
)
from app.core.rate_limit import expensive_request
from app.livedata.factory import get_fare_finder
from app.livedata.providers.yaanmitra import YaanmitraFares

router = APIRouter(prefix="/trips/{trip_id}", tags=["costs"])
FareFinder = Annotated[YaanmitraFares, Depends(get_fare_finder)]


@router.get("/costs", response_model=CostSummaryOut, summary="API-33 Read my trip's costs")
async def get_costs(trip_id: UUID, user: CurrentUser, session: DbSession) -> CostSummaryOut:
    return await service.get_costs(session, user.user_id, trip_id)


@router.patch(
    "/budget-settings",
    response_model=CostSummaryOut,
    summary="API-34 Update my trip's budget settings",
)
async def update_budget_settings(
    trip_id: UUID, body: BudgetSettingsPatch, user: CurrentUser, session: DbSession
) -> CostSummaryOut:
    return await service.update_budget_settings(session, user.user_id, trip_id, body)


@router.get(
    "/transport",
    response_model=TransportSearchOut,
    summary="API-80 Compare intercity fares to my trip's destination",
    dependencies=[Depends(expensive_request)],
)
async def search_transport(
    trip_id: UUID,
    user: CurrentUser,
    session: DbSession,
    finder: FareFinder,
    origin: Annotated[str, Query(min_length=2, max_length=60, description="Starting city")],
    travel_date: Annotated[
        date | None, Query(alias="date", description="Default: the trip's first day")
    ] = None,
) -> TransportSearchOut:
    return await service.search_transport(
        session, user.user_id, trip_id, origin, travel_date, finder
    )


@router.put(
    "/transport/choice",
    response_model=CostSummaryOut,
    summary="API-81 Count one intercity fare in my trip's budget",
    dependencies=[Depends(expensive_request)],
)
async def choose_transport(
    trip_id: UUID,
    body: IntercityChoiceIn,
    user: CurrentUser,
    session: DbSession,
    finder: FareFinder,
) -> CostSummaryOut:
    return await service.choose_transport(session, user.user_id, trip_id, body, finder)


@router.delete(
    "/transport/choice",
    response_model=CostSummaryOut,
    summary="API-82 Stop counting the intercity fare in my trip's budget",
)
async def clear_transport(trip_id: UUID, user: CurrentUser, session: DbSession) -> CostSummaryOut:
    return await service.clear_transport(session, user.user_id, trip_id)
