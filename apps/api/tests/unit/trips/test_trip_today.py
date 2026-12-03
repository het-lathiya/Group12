"""RUN-147: app.trips.service.today_in reads today's date in the destination's time zone.

The suite pins today_in (tests/conftest.py); this module keeps the real function from import time.
"""

from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from app.trips.service import today_in as real_today_in


def _close_to(actual: object, zone: ZoneInfo | None) -> bool:
    now = datetime.now(zone or UTC).date()
    return actual in {now - timedelta(days=1), now, now + timedelta(days=1)}


def test_today_follows_the_destination_time_zone() -> None:
    assert _close_to(real_today_in("Asia/Kolkata"), ZoneInfo("Asia/Kolkata"))


def test_today_is_utc_without_a_time_zone_or_with_an_unknown_one() -> None:
    assert _close_to(real_today_in(None), None)
    assert _close_to(real_today_in("Not/AZone"), None)
