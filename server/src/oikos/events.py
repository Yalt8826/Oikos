"""Events: what takes place at a time. A series is one row, and its days are worked out from it.
Birthdays and reminders are events too, of their own kind: docs/adr/015."""

import sqlite3
from calendar import monthrange
from datetime import date, timedelta

from .db import Row, Writer, rows
from .street import Missing, NotAllowed, check_hours, live

# How many days it can take to come round again. On weekdays it is a week.
LONGEST = {"month": 31, "year": 366}


def events(db: sqlite3.Connection) -> list[Row]:
    """Every event, those over long ago too: the calendar can be turned back."""
    return rows(
        db,
        """select id, kind, title, day, last_day, starts_at, ends_at, repeat_days, until, place,
                  label, remind, skip, born, notes, actor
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
        and iso not in _skipped(event)
        and _comes_round(event["repeat_days"], date.fromisoformat(event["day"]), day)
    )


def _comes_round(repeat: str, first: date, day: date) -> bool:
    if repeat not in LONGEST:
        return str(day.weekday()) in repeat
    if repeat == "year" and day.month != first.month:
        return False
    return day.day == min(first.day, monthrange(day.year, day.month)[1])


def _skipped(event: Row) -> list[str]:
    return (event.get("skip") or "").split()


def _ever(event: Row) -> bool:
    """Whether there is any day left for it to take place on."""
    first = date.fromisoformat(event["day"])
    longest = LONGEST.get(event["repeat_days"], 7) * (len(_skipped(event)) + 1)
    return any(falls_on(event, first + timedelta(days=n)) for n in range(longest))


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
    if whole["repeat_days"] is None and whole["skip"]:
        change, whole = {**change, "skip": None}, {**whole, "skip": None}
    return w.update("event", (event_id,), {name: whole[name] for name in change})


def change_days(w: Writer, event_id: str, day: date, later: bool, instead: Row | None) -> Row:
    """Takes a day out of a series, or every one from it on, and puts another event there."""
    event = w.get("event", event_id)
    if instead and (made := w.get("event", instead["id"])):
        return made  # sent twice
    if event is None or (event["deleted_at"] and instead):
        raise Missing("This event was deleted.")
    if event["deleted_at"]:
        return {}
    if event["repeat_days"] is None:
        raise NotAllowed("This event does not repeat, so there is only the one.")
    iso, before = day.isoformat(), (day - timedelta(days=1)).isoformat()
    if later:
        cut = {"until": min(before, event["until"] or before)}
    else:
        cut = {"skip": " ".join(sorted({*_skipped(event), iso}))}
    if _ever({**event, **cut}):
        w.update("event", (event_id,), cut)
    else:
        w.remove("event", event_id)
    if instead is None:
        return {}
    still = [skipped for skipped in _skipped(event) if skipped > iso]
    if later and instead["repeat_days"] and still:
        instead = {**instead, "skip": " ".join(still)}
    return add_event(w, instead)


def _sound(w: Writer, event: Row) -> Row:
    """The event with its label spelled as on the others, unless it makes no sense."""
    _check_kind(event)
    if event["last_day"] < event["day"]:
        raise NotAllowed("The last day is before the first.")
    if event["last_day"] > event["day"] and (event["starts_at"] or event["repeat_days"]):
        raise NotAllowed("Only whole days that do not repeat can be several.")
    if event["until"] is not None and event["repeat_days"] is None:
        raise NotAllowed("Only an event that repeats can go on until a day.")
    if not _ever(event):
        raise NotAllowed("It would never take place: none of its days comes before it ends.")
    others = [each for each in events(w.db) if each["id"] != event["id"]]
    known = {each["label"].casefold(): each["label"] for each in others}
    return {**event, "label": known.get(event["label"].casefold(), event["label"])}


def _check_kind(event: Row) -> None:
    if event["kind"] == "reminder":
        if event["starts_at"] is None or event["ends_at"] != event["starts_at"]:
            raise NotAllowed("A reminder has one hour: it ends when it starts.")
        if event["remind"] != 0:
            raise NotAllowed("A reminder rings at its hour.")
    else:
        check_hours(event, "An event", "lasts the whole day")
    if event["kind"] == "birthday":
        if event["starts_at"] or event["repeat_days"] != "year" or event["until"]:
            raise NotAllowed("A birthday is the whole day, every year.")
        if event["born"] and event["born"] > int(event["day"][:4]):
            raise NotAllowed("Nobody has a birthday before they are born.")
    elif event["born"]:
        raise NotAllowed("Only a birthday has a year of birth.")
