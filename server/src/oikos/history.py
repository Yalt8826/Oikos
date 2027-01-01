"""What was changed, in words, and taking a change back."""

import json
import sqlite3
from collections.abc import Iterable
from datetime import date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from .days import day_of, ends
from .db import Row, UndoRefused, Writer, row_at, rows, timestamp
from .notes import tags_of
from .street import let_go

SHOWN = timedelta(days=14)


def changes(
    db: sqlite3.Connection,
    now: datetime,
    zone: ZoneInfo,
    *,
    agents_only: bool = False,
    most: int = 50,
) -> list[Row]:
    """The last actions, newest first. One that took another back is not listed itself: the other
    says who took it back."""
    actions = rows(
        db,
        """select action, min(at) as at, actor, max(id) as last from change
           where at >= ? and (? = 0 or actor <> 'human')
             and action not in (select undone_by from change where undone_by is not null)
           group by action order by last desc limit ?""",
        (timestamp(now - SHOWN), agents_only, most),
    )
    return [
        {
            "id": action["action"],
            "at": action["at"],
            "actor": action["actor"],
            **_told(db, action["action"], zone),
            "undone_by": _undone_by(db, action["action"]),
        }
        for action in actions
    ]


def last_change(db: sqlite3.Connection) -> int:
    """Goes up with every row written, whoever wrote it."""
    return db.execute("select coalesce(max(id), 0) from change").fetchone()[0]


def undo(w: Writer, action: str) -> None:
    """Takes back everything one action wrote, and nothing that came after it."""
    if rows(w.db, "select 1 from change where action = ? and tbl = 'day_end'", (action,)):
        raise UndoRefused("A day that was ended stays ended.")
    last, undone = _follow(w.db, action)
    w.undo(action if undone else last)
    # The rest of the data may have moved on. Nothing may lean on a task that is not there.
    for task in rows(
        w.db,
        """select id, deleted_at from task where (deleted_at is not null or repeat_days is null)
           and (exists (select 1 from habit where task_id = task.id and deleted_at is null)
                or exists (select 1 from session where task_id = task.id and ended_at is null
                           and deleted_at is null))""",
    ):
        let_go(w, task["id"], gone=task["deleted_at"] is not None)
    running = w.db.execute(
        "select count(*) from session where ended_at is null and deleted_at is null"
    ).fetchone()[0]
    if running > 1:
        raise UndoRefused("Another timer is running now, so this one was left stopped.")


def _undone_by(db: sqlite3.Connection, action: str) -> str | None:
    last, undone = _follow(db, action)
    if not undone:
        return None
    return db.execute("select actor from change where action = ?", (last,)).fetchone()["actor"]


def _follow(db: sqlite3.Connection, action: str) -> tuple[str, bool]:
    """An undo can be undone, and so on: the last of them, and whether the action is undone now."""
    undone = False
    while found := db.execute(
        "select undone_by from change where action = ? and undone_by is not null", (action,)
    ).fetchone():
        action, undone = found["undone_by"], not undone
    return action, undone


def _told(db: sqlite3.Connection, action: str, zone: ZoneInfo) -> Row:
    written = rows(db, "select * from change where action = ? order by id", (action,))
    # The first row is what was asked for; the rest followed from it. Only a new timer comes after
    # the one it stopped.
    main = next((c for c in written if (c["tbl"], c["op"]) == ("session", "insert")), written[0])
    before = json.loads(main["before"]) if main["before"] else {}
    after = _after(db, main) or {}
    today = day_of(datetime.fromisoformat(main["at"]), zone, ends(db)).isoformat()
    return {
        "what": _days_of_series(db, written, before, after)
        or _WORDS[main["tbl"]](db, main["op"], before, after, today),
        # An estimate is what was asked for: worth listing, not worth announcing.
        "routine": main["tbl"] == "meal" and main["op"] == "update",
    }


def _after(db: sqlite3.Connection, change: Row) -> Row | None:
    """The row as the change left it: as it was before the next one, or as it is now."""
    later = db.execute(
        "select before from change where tbl = ? and key = ? and id > ? order by id limit 1",
        (change["tbl"], change["key"], change["id"]),
    ).fetchone()
    if later:
        return json.loads(later["before"]) if later["before"] else None
    return row_at(db, change["tbl"], *json.loads(change["key"]))


def _verb(op: str, before: Row, after: Row) -> str:
    if op == "insert":
        return "Added"
    if op == "delete":
        return "Deleted"
    return "Brought back" if before.get("deleted_at") and not after.get("deleted_at") else "Changed"


def _task(_: sqlite3.Connection, op: str, before: Row, after: Row, _today: str) -> str:
    row = after or before
    verb, name = _verb(op, before, after), _quoted(row["subject"])
    if verb == "Added":
        return f"Added the task {name}, {_when(row)}{_hours(row)}"
    if verb != "Changed":
        return f"{verb} the task {name}"
    if before["subject"] != row["subject"]:
        return f"Renamed the task {_quoted(before['subject'])} to {name}"
    same_days = (before["due"], before["repeat_days"]) == (row["due"], row["repeat_days"])
    if same_days and _hours(before) != _hours(row):
        if not _hours(row):
            return f"Took the hours off the task {name}"
        return f"Planned the task {name}{_hours(row)}"
    if before["repeat_days"] == row["repeat_days"] is None:
        return f"Moved the task {name} to {_date(row['due'])}{_hours(row)}"
    if row["repeat_days"] is None:
        return f"Made {name} a one-time task, {_when(row)}"
    if before["repeat_days"] == row["repeat_days"]:
        return f"Changed the first day of the task {name}"
    return f"Made the task {name} repeat {_when(row)}"


def _tick(db: sqlite3.Connection, op: str, before: Row, after: Row, today: str) -> str:
    row = after or before
    table, key = ("task", "task_id") if "task_id" in row else ("habit", "habit_id")
    named = db.execute(
        f"select * from {table} where id = ?",  # noqa: S608
        (row[key],),
    ).fetchone()
    name = _quoted(named["subject" if table == "task" else "name"])
    verb = "Ticked" if op == "insert" else "Unticked"
    return f"{verb} {name} for {_date(row['day'])}" if row["day"] != today else f"{verb} {name}"


def _habit(_: sqlite3.Connection, op: str, before: Row, after: Row, _today: str) -> str:
    row = after or before
    verb, name = _verb(op, before, after), _quoted(row["name"])
    if verb == "Changed" and before["name"] != row["name"]:
        return f"Renamed the habit {_quoted(before['name'])} to {name}"
    # Rows from before there were set days do not have them.
    was, days = before.get("repeat_days"), row.get("repeat_days")
    if verb == "Added" and days:
        return f"Added the habit {name}, {_on_days(days)}"
    if verb == "Changed" and was != days and before["task_id"] == row["task_id"]:
        planned = f"Planned the habit {name} {_on_days(days)}" if days else ""
        return planned or f"Took the set days off the habit {name}"
    return f"{verb} the habit {name}"


def _subtask(db: sqlite3.Connection, op: str, before: Row, after: Row, _today: str) -> str:
    row = after or before
    verb, name = _verb(op, before, after), _quoted(row["name"])
    of = f"of {_task_name(db, row['task_id'])}"
    if verb == "Changed" and before["name"] != row["name"]:
        return f"Renamed the subtask {_quoted(before['name'])} to {name}"
    if verb == "Changed":
        return f"{'Ticked' if row['done_on'] else 'Unticked'} the subtask {name} {of}"
    return f"{verb} the subtask {name} {of}"


def _linked(db: sqlite3.Connection, before: Row, after: Row) -> str:
    """'for the subtask “Question 3”' when that is all that changed. Rows from before there were
    subtasks do not have the column."""
    was, now = before.get("subtask_id"), after.get("subtask_id")
    if was == now or {**before, "subtask_id": now} != after:
        return ""
    if now is None:
        return "for the whole task"
    name = db.execute("select name from subtask where id = ?", (now,)).fetchone()[0]
    return f"for the subtask {_quoted(name)}"


def _session(db: sqlite3.Connection, op: str, before: Row, after: Row, _today: str) -> str:
    row = after or before
    on = _task_name(db, row["task_id"])
    verb = _verb(op, before, after)
    if verb == "Added" and row["ended_at"] is None:
        return f"Started a session on {on}"
    if verb == "Changed" and before["ended_at"] is None and row["ended_at"]:
        return f"Ended the session on {on}"
    if verb == "Changed" and (linked := _linked(db, before, row)):
        return f"Marked a session on {on} as {linked}"
    return f"{verb} a session on {on}"


def _note(db: sqlite3.Connection, op: str, before: Row, after: Row, _today: str) -> str:
    row = after or before
    verb, on = _verb(op, before, after), _task_name(db, row["task_id"])
    if verb == "Changed" and (linked := _linked(db, before, row)):
        return f"Marked a note on {on} as {linked}"
    return f"{verb} a note on {on}"


def _quote(_: sqlite3.Connection, op: str, before: Row, after: Row, _today: str) -> str:
    return f"{_verb(op, before, after)} the quote {_quoted((after or before)['text'])}"


def _page(_: sqlite3.Connection, op: str, before: Row, after: Row, _today: str) -> str:
    row = after or before
    verb, name = _verb(op, before, after).replace("Added", "Wrote"), _quoted(row["text"])
    if verb == "Changed" and row["photo"] and not before.get("photo"):
        return f"Added a photo to the note {name}"
    if verb == "Changed" and before["text"] == row["text"]:
        tags = tags_of(row)
        return f"Tagged the note {name}: {', '.join(tags)}" if tags else f"Untagged the note {name}"
    return f"{verb} the note {name}"


def _meal(_: sqlite3.Connection, op: str, before: Row, after: Row, _today: str) -> str:
    row = after or before
    verb, name = _verb(op, before, after).replace("Added", "Logged"), _quoted(row["text"])
    if verb == "Changed" and row["counted_by"] and row["kcal"] != before["kcal"]:
        how = "Typed in" if row["counted_by"] == "human" else "Estimated"
        return f"{how} {row['kcal']} kcal for {name}"
    if verb == "Changed" and before["text"] == row["text"] and row["counted_by"] is None:
        return f"Asked again about {name}"
    return f"{verb} the meal {name}"


def _planned_meal(_: sqlite3.Connection, op: str, before: Row, after: Row, _today: str) -> str:
    row = after or before
    verb, name = _verb(op, before, after), _quoted(row["text"])
    when = f"{_date(row['day'])}{f', {row["at"]}' if row['at'] else ''}"
    if verb == "Added":
        return f"Planned the meal {name} for {when}"
    if verb == "Changed" and before["text"] != row["text"]:
        return f"Changed the planned meal {_quoted(before['text'])} to {name}"
    if verb == "Changed":
        return f"Moved the planned meal {name} to {when}"
    return f"{verb} the planned meal {name}"


def _event(_: sqlite3.Connection, op: str, before: Row, after: Row, _today: str) -> str:
    row = after or before
    verb, kind = _verb(op, before, after), _kind(row)
    name = f"{kind} {_quoted(row['title'])}"
    if verb == "Added":
        rings = row["remind"] is not None and kind != "reminder"
        reminder = f", with a reminder {_ahead(row)}" if rings else ""
        return f"Added the {name}, {_takes_place(row)}{reminder}"
    if verb == "Changed" and before["title"] != row["title"]:
        return f"Renamed the {kind} {_quoted(before['title'])} to {_quoted(row['title'])}"
    if verb == "Changed" and _takes_place(before) != _takes_place(row):
        return f"Moved the {name}: {_takes_place(row)}"
    if verb == "Changed" and before["remind"] != row["remind"]:
        if row["remind"] is None:
            return f"Took the reminder off the {name}"
        return f"Set the reminder for the {name}: {_ahead(row)}"
    if verb == "Changed" and (before.get("notes") or "") != (row.get("notes") or ""):
        return f"{'Changed' if row['notes'] else 'Deleted'} the notes of the {name}"
    return f"{verb} the {name}"


def _kind(event: Row) -> str:
    """Older changes do not have the column."""
    return event.get("kind") or "event"


def _activity(db: sqlite3.Connection, op: str, before: Row, after: Row, _today: str) -> str:
    row = after or before
    verb, name = _verb(op, before, after).replace("Added", "Logged"), _quoted(row["title"])
    habit = _habit_name(db, row.get("habit_id"))
    if verb == "Logged":
        did = "" if row["kind"] == "other" else f"{row['kind']} on "
        counts = f", for the habit {habit}" if habit else ""
        return f"Logged the activity {name}, {did}{_date(row['day'])}{_hours(row)}{counts}"
    if verb == "Changed" and before.get("habit_id") != row.get("habit_id"):
        return f"Made the activity {name} count for {f'the habit {habit}' if habit else 'no habit'}"
    return f"{verb} the activity {name}"


def _days_of_series(db: sqlite3.Connection, written: list[Row], before: Row, after: Row) -> str:
    """'Took 28 December out of the event …'. Nothing for a change to all its days, or to none."""
    if written[0]["tbl"] != "event" or not before:
        return ""
    name = f"{_kind(before)} {_quoted(before['title'])}"
    skipped = set((after.get("skip") or "").split()) - set((before.get("skip") or "").split())
    day = _date(min(skipped)) if skipped else ""
    made = next((_after(db, change) for change in written[1:] if change["op"] == "insert"), None)
    if made is None:
        return f"Took {day} out of the {name}" if day else ""
    which = f"on {day}" if day else f"from {_date(made['day'])} on"
    renamed = f"{_quoted(made['title'])}, " if made["title"] != before["title"] else ""
    return f"Changed the {name} {which}: {renamed}{_takes_place(made)}"


def _day_end(_: sqlite3.Connection, _op: str, _before: Row, after: Row, _today: str) -> str:
    return f"Ended {_date(after['day'])}"


_WORDS: dict[str, Any] = {
    "day_end": _day_end,
    "task": _task,
    "task_done": _tick,
    "habit": _habit,
    "habit_tick": _tick,
    "subtask": _subtask,
    "session": _session,
    "task_note": _note,
    "quote": _quote,
    "note": _page,
    "meal": _meal,
    "planned_meal": _planned_meal,
    "event": _event,
    "activity": _activity,
}

_WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")


def _when(task: Row) -> str:
    """'for 24 December', 'every day', 'every Sunday', 'on Mon, Wed, Fri'"""
    days = task["repeat_days"]
    return f"for {_date(task['due'])}" if days is None else _on_days(days)


def _on_days(days: str) -> str:
    if len(days) == 7:
        return "every day"
    names = _named(days)
    return f"every {names[0]}" if len(names) == 1 else f"on {', '.join(n[:3] for n in names)}"


def _takes_place(event: Row) -> str:
    """'26 December, 11:00 to 11:45', '31 December to 2 January', 'every Sunday, 19:00 to 19:30'"""
    when = _date(event["day"])
    if event["repeat_days"] == "month":
        when = f"every month on day {date.fromisoformat(event['day']).day}"
    elif event["repeat_days"] == "year":
        when = f"every year on {when}"
    elif event["repeat_days"]:
        when = _when(event)
    elif event["last_day"] > event["day"]:
        when += f" to {_date(event['last_day'])}"
    until = f" until {_date(event['until'])}" if event["until"] else ""
    return when + until + _hours(event)


def _hours(row: Row) -> str:
    """', 17:00 to 18:30', if it has any. Older changes of tasks do not have the column. A reminder
    has only the one."""
    if not row.get("starts_at"):
        return ""
    until = "" if row["ends_at"] == row["starts_at"] else f" to {row['ends_at']}"
    return f", {row['starts_at']}{until}"


def _ahead(event: Row) -> str:
    """'10 min before', '1 day before'; for whole days 'at 09:00 the day before'"""
    minutes = event["remind"]
    if event["starts_at"] is None:
        back, clock = divmod(9 * 60 - minutes, 24 * 60)
        day = {0: "that day", -1: "the day before"}.get(back, f"{-back} days before")
        return f"at {clock // 60:02}:{clock % 60:02} {day}"
    if minutes == 0:
        return "when it starts"
    for size, one in ((24 * 60, "day"), (60, "hour")):
        if minutes % size == 0:
            return f"{minutes // size} {one}{'' if minutes == size else 's'} before"
    return f"{minutes} min before"


def _named(days: Iterable[str]) -> list[str]:
    return [_WEEKDAYS[int(day)] for day in days]


def _date(day: str) -> str:
    return f"{date.fromisoformat(day):%-d %B}"


def _quoted(text: str) -> str:
    line = " ".join(text.split())
    return f"“{line if len(line) <= 80 else line[:79].rstrip() + '…'}”"


def _habit_name(db: sqlite3.Connection, habit_id: str | None) -> str:
    named = db.execute("select name from habit where id = ?", (habit_id,)).fetchone()
    return _quoted(named[0]) if named else ""


def _task_name(db: sqlite3.Connection, task_id: str) -> str:
    return _quoted(db.execute("select subject from task where id = ?", (task_id,)).fetchone()[0])
