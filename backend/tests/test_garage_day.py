"""The garage day is the date in Colombo, whatever the machine's clock says
(AGENT.md §9, Decision 83)."""

from __future__ import annotations

from datetime import UTC, date, datetime

import pytest

from agent import garage_day
from agent.services.errors import Invalid

#: 01:15 on Monday 12 October in Colombo — still Sunday 11 October in UTC.
AFTER_MIDNIGHT = datetime(2026, 10, 11, 19, 45, tzinfo=UTC)


def test_today_is_the_date_in_colombo(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(garage_day, "_now", lambda: AFTER_MIDNIGHT.astimezone(garage_day.ZONE))
    assert garage_day.today() == date(2026, 10, 12)


def test_a_day_starts_at_midnight_in_colombo() -> None:
    assert garage_day.start_of(date(2026, 10, 12)).astimezone(UTC) == \
        datetime(2026, 10, 11, 18, 30, tzinfo=UTC)
    assert garage_day.day_of("due_at") == "(due_at AT TIME ZONE 'Asia/Colombo')::date"


def test_a_time_without_an_offset_is_colombo_time() -> None:
    assert garage_day.moment("2026-10-12T09:00") == datetime(2026, 10, 12, 3, 30, tzinfo=UTC)
    assert garage_day.moment(" 2026-10-12T09:00Z ") == datetime(2026, 10, 12, 9, 0, tzinfo=UTC)
    with pytest.raises(Invalid, match="ISO 8601"):
        garage_day.moment("tomorrow at 9")


def test_a_day_is_parsed_strictly_never_by_sql() -> None:
    """"03/04/2026" would be 4 March under DateStyle MDY, and "next week" a 500 (A4)."""
    assert garage_day.parse_day("2026-10-12") == date(2026, 10, 12)
    for text in ("03/04/2026", "next week", ""):
        with pytest.raises(Invalid, match="week_of is a date, YYYY-MM-DD"):
            garage_day.parse_day(text, "week_of")


def test_a_timestamp_leaves_in_colombo_time() -> None:
    """A timestamp from a UTC database session goes out as Colombo wall time (A1)."""
    out = garage_day.local(datetime(2026, 10, 11, 20, 0, tzinfo=UTC))
    assert out.isoformat() == "2026-10-12T01:30:00+05:30"
    assert garage_day.local(datetime(2026, 10, 12, 1, 30)) == datetime(2026, 10, 12, 1, 30)
