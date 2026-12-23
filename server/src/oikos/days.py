"""A day runs from 04:00 to 04:00: a tick at 01:30 belongs to the evening before."""

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

DAY_STARTS = timedelta(hours=4)


def day_of(now: datetime, zone: ZoneInfo) -> date:
    return (now.astimezone(zone) - DAY_STARTS).date()
