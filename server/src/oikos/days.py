"""A day runs from 04:00 to 04:00: a tick at 01:30 belongs to the evening before. After midnight it
can be ended by hand, and then the next day begins at once. That is never taken back: what was
written since belongs to the new day."""

import sqlite3
from collections.abc import Mapping
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from .db import Row, Writer, rows, timestamp
from .street import NotAllowed

DAY_STARTS = timedelta(hours=4)


def day_of(at: datetime, zone: ZoneInfo, ends: Mapping[str, str]) -> date:
    """Ends: the days that were ended by hand, and when."""
    day = (at.astimezone(zone) - DAY_STARTS).date()
    ended_at = ends.get(day.isoformat())
    return day + timedelta(days=1) if ended_at and timestamp(at) >= ended_at else day


def listed(db: sqlite3.Connection) -> list[Row]:
    return rows(db, "select day, ended_at from day_end order by day")


def ends(db: sqlite3.Connection) -> dict[str, str]:
    return {row["day"]: row["ended_at"] for row in listed(db)}


def end_day(w: Writer, day: str, at: datetime, zone: ZoneInfo) -> Row:
    """The first time counts, if two devices end the same day."""
    if w.actor != "human":
        raise NotAllowed("Only the app ends a day.")
    if day_of(at, zone, {}).isoformat() != day or at.astimezone(zone).date().isoformat() == day:
        raise NotAllowed("A day can be ended between midnight and 04:00.")
    return w.insert("day_end", {"day": day, "ended_at": timestamp(at)})
