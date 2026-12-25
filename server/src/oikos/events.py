"""Events: what takes place at a time. A series is one row, and its days are worked out from it."""

import sqlite3
from datetime import date, timedelta

from .db import Row, Writer, rows
from .street import NotAllowed, live


def events(db: sqlite3.Connection) -> list[Row]:
    """Every event, those over long ago too: the calendar can be turned back."""
    return rows(
        db,
        """select id, title, day, last_day, starts_at, ends_at, repeat_days, until, place, label,
                  remind, actor
           from event where deleted_at is null order by day, starts_at, created_at, id""",
    )


def on_day(db: sqlite3.Connection, day: date) -> list[Row]:
    """Whole days first, then by the clock."""
    found = [event for event in events(db) if falls_on(event, day)]
    return sorted(found, key=lambda event: event["starts_at"] or "")


def falls_on(event: Row, day: date) -> bool:
    iso = day.isoformat()
    if event["repeat_days"] is None:
        return event["day"] <= iso <= event["last_day"]
    return (
        event["day"] <= iso
        and (event["until"] is None or iso <= event["until"])
        and str(day.weekday()) in event["repeat_days"]
    )


def add_event(w: Writer, values: Row) -> Row:
    values = {**values, "last_day": values["last_day"] or values["day"]}
    return w.insert("event", _sound(w, values))


def edit_event(w: Writer, event_id: str, change: Row) -> Row:
    event = live(w, "event", event_id)
    if "day" in change and "last_day" not in change:  # moved, as long as it was
        moved = date.fromisoformat(change["day"]) - date.fromisoformat(event["day"])
        last = date.fromisoformat(event["last_day"]) + moved
        change = {**change, "last_day": last.isoformat()}
    whole = _sound(w, {**event, **change})
    return w.update("event", (event_id,), {name: whole[name] for name in change})


def _sound(w: Writer, event: Row) -> Row:
    """The event with its label spelled as on the others, unless it makes no sense."""
    if (event["starts_at"] is None) != (event["ends_at"] is None):
        raise NotAllowed("An event has both a start and an end, or lasts the whole day.")
    if event["starts_at"] is not None and event["starts_at"] == event["ends_at"]:
        raise NotAllowed("An event cannot end when it starts.")
    if event["last_day"] < event["day"]:
        raise NotAllowed("The last day is before the first.")
    if event["last_day"] > event["day"] and (event["starts_at"] or event["repeat_days"]):
        raise NotAllowed("Only whole days that do not repeat can be several.")
    if event["until"] is not None and event["repeat_days"] is None:
        raise NotAllowed("Only an event that repeats can go on until a day.")
    first = date.fromisoformat(event["day"])
    if not any(falls_on(event, first + timedelta(days=n)) for n in range(7)):
        raise NotAllowed("It would never take place: none of its weekdays comes before it ends.")
    others = [each for each in events(w.db) if each["id"] != event["id"]]
    known = {each["label"].casefold(): each["label"] for each in others}
    return {**event, "label": known.get(event["label"].casefold(), event["label"])}
