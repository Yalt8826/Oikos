"""Activities: what was done for its own sake, like a film or a game. Written down afterwards.
One that counts for a habit, like the gym, ticks it."""

import sqlite3
from datetime import datetime
from zoneinfo import ZoneInfo

from .days import day_of, ends
from .db import Row, Writer, rows
from .street import Missing, NotAllowed, live, set_lit


def activities(db: sqlite3.Connection, day: str | None = None) -> list[Row]:
    """All of them, or those of a day, by the clock."""
    return rows(
        db,
        """select id, kind, title, day, starts_at, ends_at, place, habit_id, actor
           from activity
           where deleted_at is null and coalesce(day = :day, :day is null)
           order by day, starts_at, created_at, id""",
        {"day": day},
    )


def add_activity(w: Writer, values: Row, zone: ZoneInfo) -> Row:
    if known := w.get("activity", values["id"]):
        return known  # sent twice
    added = w.insert("activity", _sound(_with_habit(w, values)))
    _move_tick(w, None, added, zone)
    return added


def edit_activity(w: Writer, activity_id: str, change: Row, zone: ZoneInfo) -> Row:
    before = live(w, "activity", activity_id)
    _sound({**before, **change})
    after = w.update("activity", (activity_id,), _with_habit(w, change))
    _move_tick(w, before, after, zone)
    return after


def delete_activity(w: Writer, activity_id: str, zone: ZoneInfo) -> None:
    before = w.get("activity", activity_id)
    w.remove("activity", activity_id)
    if before and not before["deleted_at"]:
        _move_tick(w, before, None, zone)


def _with_habit(w: Writer, values: Row) -> Row:
    """What was done is kept, also when its habit was deleted before the phone could send it."""
    if not values.get("habit_id"):
        return values
    habit = w.get("habit", values["habit_id"])
    if habit is None:
        raise Missing("There is no such habit.")
    return {**values, "habit_id": None} if habit["deleted_at"] else values


def _move_tick(w: Writer, before: Row | None, after: Row | None, zone: ZoneInfo) -> None:
    """The habit's tick goes where the activity goes, and with it when it is deleted. It stays if
    another activity counts for the same habit on that day."""
    was, now = _ticks(w, before, zone), _ticks(w, after, zone)
    if was == now:
        return
    if was and was not in [_ticks(w, other, zone) for other in activities(w.db)]:
        set_lit(w, *was, False)
    if now:
        set_lit(w, *now, True)


def _ticks(w: Writer, activity: Row | None, zone: ZoneInfo) -> tuple[str, str] | None:
    """The habit and its day. An activity goes by the calendar and a habit by the app's day, so the
    gym at 00:30 counts for the evening before."""
    if activity is None or activity["habit_id"] is None:
        return None
    habit = w.get("habit", activity["habit_id"])
    if habit is None or habit["deleted_at"]:
        return None
    if activity["starts_at"] is None:
        return habit["id"], activity["day"]
    began = datetime.fromisoformat(f"{activity['day']}T{activity['starts_at']}")
    return habit["id"], day_of(began.replace(tzinfo=zone), zone, ends(w.db)).isoformat()


def _sound(activity: Row) -> Row:
    if (activity["starts_at"] is None) != (activity["ends_at"] is None):
        raise NotAllowed("An activity has both a start and an end, or only its day.")
    if activity["starts_at"] is not None and activity["starts_at"] == activity["ends_at"]:
        raise NotAllowed("An activity cannot end when it starts.")
    return activity
