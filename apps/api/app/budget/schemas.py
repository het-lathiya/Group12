"""Cost shapes (specification §6.5 CostSummaryOut; §6.6.6 API-33, API-34; §9.3.1 BF-07 to BF-12).

Every amount is computed by budget/engine.py in minor units and travels as an IMD-05 string.
"""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Final, Literal, Self
from uuid import UUID

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)
from pydantic_core import PydanticCustomError

from app.schemas.common import MoneyAmount
from app.validation.schemas import Finding

NonNegativeMoney = Annotated[MoneyAmount, Field(ge=0)]

# IMD-234: the largest transport allowance per day and stay budget per night accepted.
SETTING_MAX: Final = Decimal("1000000.00")


def _at_most(label: str) -> AfterValidator:
    def check(value: Decimal) -> Decimal:
        if value > SETTING_MAX:
            raise PydanticCustomError("setting_max", f"{label} can be at most 1,000,000.")
        return value

    return AfterValidator(check)


TransportAllowance = Annotated[NonNegativeMoney, _at_most("Transport allowance per day")]
StayBudget = Annotated[NonNegativeMoney, _at_most("Stay budget per night")]


class AmountRange(BaseModel):
    min: MoneyAmount
    max: MoneyAmount


class Contingency(BaseModel):
    pct: int
    amount: MoneyAmount


class PerTraveller(BaseModel):
    travellers: int
    largest_share: MoneyAmount
    label: Literal["average"]


class BudgetStatus(BaseModel):
    amount: MoneyAmount | None
    status: Literal["none", "near", "exceeded"]
    ratio_pct: int | None
    excess: MoneyAmount | None = Field(description="Null unless the status is exceeded")

    @model_validator(mode="after")
    def _excess_only_when_exceeded(self) -> Self:
        if (self.excess is not None) != (self.status == "exceeded"):
            raise ValueError("excess is set exactly when the status is exceeded")
        return self


class DayCostLine(BaseModel):
    day_number: int
    min: MoneyAmount
    max: MoneyAmount
    contingency_share: MoneyAmount


class CategoryCostLine(BaseModel):
    category: Literal["activities", "food", "transport", "accommodation", "other", "contingency"]
    min: MoneyAmount
    max: MoneyAmount
    label: Literal["curated", "estimate", "unavailable", "traveller_input"]


class BudgetSettingsOut(BaseModel):
    transport_allowance_per_day: MoneyAmount | None
    stay_budget_per_night: MoneyAmount | None
    contingency_pct: int
    intercity: "IntercityChoiceOut | None" = Field(
        None, description="The intercity fare counted on day 1 (RUN-146), if one was chosen"
    )


class CostSummaryOut(BaseModel):
    currency: str
    estimate: AmountRange
    contingency: Contingency
    planning_total: MoneyAmount
    per_traveller: PerTraveller
    budget: BudgetStatus
    by_day: list[DayCostLine]
    by_category: list[CategoryCostLine]
    alerts: list[Finding] = Field(description="BUDGET_NEAR and BUDGET_EXCEEDED findings")
    complete: bool
    incomplete_items: list[UUID]
    settings: BudgetSettingsOut


class BudgetSettingsPatch(BaseModel):
    """API-34 body: any of the three settings; an amount may be null to clear it."""

    model_config = ConfigDict(extra="forbid")

    transport_allowance_per_day: TransportAllowance | None = None
    stay_budget_per_night: StayBudget | None = None
    contingency_pct: int | None = Field(None, ge=0, le=50)


# ---------- Intercity fares (RUN-146; Yaanmitra) ----------

FareLabel = Literal["listed", "estimated"]


class IntercityChoiceOut(BaseModel):
    """The fare counted in the budget: INR for the whole group, one way, on day 1."""

    origin: str = Field(description="Yaanmitra place id of the starting city")
    amount: MoneyAmount
    currency: Literal["INR"] = "INR"
    fare: FareLabel = Field(description="listed: as the site lists it for that date; estimated")
    summary: str
    read_at: datetime | None = Field(description="When Yaanmitra read the fare from its source")


class TransportPlace(BaseModel):
    id: str
    name: str
    state: str | None


class TransportOption(BaseModel):
    option_id: str = Field(description="Choose it with API PUT /transport/choice")
    mode: str
    title: str
    operator: str | None
    subtitle: str | None
    depart: str = Field(description="Local India time, YYYY-MM-DDTHH:MM")
    arrive: str = Field(description="Local India time, YYYY-MM-DDTHH:MM")
    duration_min: int
    stops: int | None
    price: MoneyAmount = Field(description="INR, all travellers (per-person modes) or one vehicle")
    price_per: Literal["person", "vehicle"]
    fare: FareLabel
    price_note: str | None
    source_name: str | None
    source_url: str | None
    read_at: datetime | None
    booking_url: str | None = Field(description="The operator's or site's page; never a booking")


class TransportMode(BaseModel):
    mode: str
    count: int = Field(description="How many the source listed; options holds the shown ones")
    options: list[TransportOption]


class TransportSearchOut(BaseModel):
    origin: TransportPlace
    destination: TransportPlace
    date: date
    passengers: int
    currency: Literal["INR"] = "INR"
    data: Literal["snapshot", "live", "none"] = Field(
        description="snapshot: stored by Yaanmitra (at most 48 h old); live: searched now; "
        "none: no route between the two places"
    )
    read_at: datetime | None
    retrieved_at: datetime = Field(description="When this server received the answer")
    modes: list[TransportMode]
    notes: list[str]
    attribution: str
    chosen: IntercityChoiceOut | None


class IntercityChoiceIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    origin: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=60)]
    date: date
    option_id: Annotated[str, StringConstraints(pattern=r"^[a-z]{2,12}:[0-9]{1,3}$")]


BudgetSettingsOut.model_rebuild()
CostSummaryOut.model_rebuild()
