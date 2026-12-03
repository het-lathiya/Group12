"""RUN-147 profile rules of app/auth/service.py and app/auth/iso_codes.py (FR-004)."""

import pytest

from app.auth.iso_codes import COUNTRY_CODES, CURRENCY_CODES
from app.auth.service import valid_display_name


def test_the_country_list_is_the_assigned_iso_3166_1_alpha_2_list() -> None:
    assert len(COUNTRY_CODES) == 249
    assert {"IN", "US", "GB", "AE", "XK"} & COUNTRY_CODES == {"IN", "US", "GB", "AE"}
    assert "ZZ" not in COUNTRY_CODES
    assert all(len(code) == 2 and code.isupper() for code in COUNTRY_CODES)


def test_the_currency_list_holds_the_profile_choices_and_no_test_codes() -> None:
    assert {"INR", "USD", "EUR", "GBP"} <= CURRENCY_CODES
    assert not {"XXX", "XTS", "XAU", "XDR", "ABC", "HRK"} & CURRENCY_CODES
    assert all(len(code) == 3 and code.isupper() for code in CURRENCY_CODES)


@pytest.mark.parametrize("name", ["A", "Asha Patel", "  Asha  ", "O'Neil-Smith", "आशा", "x" * 60])
def test_display_names_with_letters_are_valid(name: str) -> None:
    assert valid_display_name(name)


@pytest.mark.parametrize(
    "name", ["12345", "<b>x</b>", "a>b", "   ", "", "!!!", "Asha\u0007", "x" * 61, "Tab\there"]
)
def test_display_names_without_letters_or_with_markup_or_control_characters_are_invalid(
    name: str,
) -> None:
    assert not valid_display_name(name)
