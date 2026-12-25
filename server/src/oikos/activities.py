"""Activities: what was done for its own sake, like a film or a game. Written down afterwards."""

import sqlite3

from .db import Row, Writer, rows
from .street import NotAllowed, live


def activities(db: sqlite3.Connection, day: str | None = None) -> list[Row]:
    """All of them, or those of a day, by the clock."""
    return rows(
        db,
        """select id, kind, title, day, starts_at, ends_at, place, actor from activity
           where deleted_at is null and coalesce(day = :day, :day is null)
           order by day, starts_at, created_at, id""",
        {"day": day},
    )


def add_activity(w: Writer, values: Row) -> Row:
    return w.insert("activity", _sound(values))


def edit_activity(w: Writer, activity_id: str, change: Row) -> Row:
    _sound({**live(w, "activity", activity_id), **change})
    return w.update("activity", (activity_id,), change)


def _sound(activity: Row) -> Row:
    if (activity["starts_at"] is None) != (activity["ends_at"] is None):
        raise NotAllowed("An activity has both a start and an end, or only its day.")
    if activity["starts_at"] is not None and activity["starts_at"] == activity["ends_at"]:
        raise NotAllowed("An activity cannot end when it starts.")
    return activity
