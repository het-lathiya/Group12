"""Cost shapes (specification §6.5 CostSummaryOut; §6.6.6 API-33, API-34; §9.3.1 BF-07 to BF-12).

Every amount is computed by budget/engine.py in minor units and travels as an IMD-05 string.
"""

from decimal import Decimal
from typing import Annotated, Final, Literal, Self
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator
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
