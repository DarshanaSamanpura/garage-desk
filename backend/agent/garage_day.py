"""The garage day (AGENT.md §9, Decision 83).

Every date the business uses — the cash-up day, today's bookings, due and overdue
dates, reminders, the weekly summary, report file names — is the date in Colombo,
whatever the server's or the database's clock says. Code asks this module for
"today" and for a timestamp's day; never ``date.today()``, ``current_date`` or
``<timestamp>::date``, which follow the machine's or the database session's zone.

The same holds both ways at the edge: a time typed without an offset is Colombo time
(``moment``), a day is parsed strictly here, never by SQL's ``::date`` (``parse_day``),
and a timestamp leaves Garage Desk in Colombo time (``local``).
"""

from __future__ import annotations

from datetime import date, datetime, time
from zoneinfo import ZoneInfo

from agent.services.errors import Invalid

ZONE_NAME = "Asia/Colombo"
ZONE = ZoneInfo(ZONE_NAME)


def _now() -> datetime:
    """The current moment in Colombo. Tests pin the clock by replacing this."""
    return datetime.now(ZONE)


def today() -> date:
    """Today's date in Colombo."""
    return _now().date()


def start_of(day: date) -> datetime:
    """Midnight in Colombo at the start of ``day``, a moment to compare timestamps with."""
    return datetime.combine(day, time(), ZONE)


def day_of(column: str) -> str:
    """SQL for the Colombo date of a timestamp column (a fixed column name, never input)."""
    return f"({column} AT TIME ZONE '{ZONE_NAME}')::date"


def moment(text: str) -> datetime:
    """An ISO 8601 moment; without an offset it is read as Colombo time."""
    try:
        value = datetime.fromisoformat(text.strip())
    except ValueError:
        raise Invalid("give the time as ISO 8601, e.g. 2026-10-11T17:00") from None
    return value if value.tzinfo else value.replace(tzinfo=ZONE)


def parse_day(text: str, what: str = "day") -> date:
    """A date given as YYYY-MM-DD, and nothing else: never left to SQL's ``::date``, which
    reads "03/04/2026" by the session's DateStyle and fails on "next week" with a 500."""
    try:
        return date.fromisoformat(text.strip())
    except (ValueError, AttributeError):
        raise Invalid(f"{what} is a date, YYYY-MM-DD") from None


def local(value: datetime) -> datetime:
    """A timestamp as Colombo wall time, for what leaves Garage Desk (a naive one is kept)."""
    return value.astimezone(ZONE) if value.tzinfo else value
