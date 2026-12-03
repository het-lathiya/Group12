"""RUN-147, IMD-234: budget settings amounts are at most 1,000,000.00 (API-34 body)."""

from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.budget.schemas import BudgetSettingsPatch


@pytest.mark.parametrize("field", ["transport_allowance_per_day", "stay_budget_per_night"])
def test_one_million_is_allowed(field: str) -> None:
    patch = BudgetSettingsPatch.model_validate({field: "1000000.00"})
    assert getattr(patch, field) == Decimal("1000000.00")


@pytest.mark.parametrize(
    ("field", "message"),
    [
        ("transport_allowance_per_day", "Transport allowance per day can be at most 1,000,000."),
        ("stay_budget_per_night", "Stay budget per night can be at most 1,000,000."),
    ],
)
def test_more_than_one_million_is_rejected(field: str, message: str) -> None:
    with pytest.raises(ValidationError) as caught:
        BudgetSettingsPatch.model_validate({field: "1000000.01"})
    errors = caught.value.errors()
    assert [(e["loc"], e["msg"]) for e in errors] == [((field,), message)]


def test_negative_amounts_are_still_rejected() -> None:
    with pytest.raises(ValidationError):
        BudgetSettingsPatch.model_validate({"stay_budget_per_night": "-1.00"})
