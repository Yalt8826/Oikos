"""Tasks, habits, and the one tick they share. Every write goes through a Writer, so all of it
can be undone."""

import sqlite3
from datetime import date, timedelta
from typing import Any

from .db import Row, Writer, rows

RECENT = timedelta(days=14)


class Missing(Exception):
    """There is no such row, or it was deleted."""


class NotAllowed(Exception):
    """The message says why, in words for the user."""


def everything(db: sqlite3.Connection, today: date) -> dict[str, Any]:
    """What the app keeps a copy of: tasks that still matter with all that belongs to them, every
    habit with all its days, and the quotes."""
    since = (today - RECENT).isoformat()
    tasks = rows(
        db,
        """select id, subject, due, repeat_days, starts_at, ends_at, actor from task
           where deleted_at is null and (
               repeat_days is not null
               or not exists (select 1 from task_done where task_id = task.id)
               or exists (select 1 from task_done where task_id = task.id and day >= ?))
           order by created_at, id""",
        (since,),
    )
    done = rows(
        db,
        """select task_id, day from task_done join task on task.id = task_id
           where deleted_at is null and day >= ? order by day""",
        (since,),
    )
    habits = rows(
        db,
        """select id, name, per_week, repeat_days, task_id, position, actor from habit
           where deleted_at is null order by position""",
    )
    ticks: dict[str, list[str]] = {habit["id"]: [] for habit in habits}
    for tick in rows(db, "select habit_id, day from habit_tick order by day"):
        if tick["habit_id"] in ticks:
            ticks[tick["habit_id"]].append(tick["day"])
    listed = {task["id"] for task in tasks}
    sessions = rows(
        db,
        """select id, task_id, subtask_id, first_id, kind, day, started_at, ended_at, note, actor
           from session where deleted_at is null order by started_at, id""",
    )
    notes = rows(
        db,
        """select id, task_id, subtask_id, session_id, text, written_at, actor from task_note
           where deleted_at is null order by written_at, id""",
    )
    subtasks = rows(
        db,
        """select id, task_id, name, done_on, actor from subtask
           where deleted_at is null order by position, id""",
    )
    return {
        "day": today.isoformat(),
        "tasks": tasks,
        "done": done,
        "subtasks": [row for row in subtasks if row["task_id"] in listed],
        "sessions": [row for row in sessions if row["task_id"] in listed],
        "notes": [row for row in notes if row["task_id"] in listed],
        "quotes": rows(
            db,
            """select id, text, author, day from quote
               where deleted_at is null order by created_at, id""",
        ),
        "habits": [{**habit, "days": ticks[habit["id"]]} for habit in habits],
        "next_position": _next_position(db),
    }


def add_task(w: Writer, values: Row) -> Row:
    check_hours(values, "A task", "neither")
    return w.insert("task", values)


def edit_task(w: Writer, task_id: str, values: Row) -> Row:
    check_hours({**live(w, "task", task_id), **values}, "A task", "neither")
    task = w.update("task", (task_id,), values)
    if task["repeat_days"] is None:
        _unlink(w, task_id)  # only a repeating task can light a habit
    return task


def delete_task(w: Writer, task_id: str) -> None:
    w.remove("task", task_id)
    let_go(w, task_id, gone=True)


def let_go(w: Writer, task_id: str, *, gone: bool) -> None:
    """For a task that was deleted or repeats no longer: no habit follows it, and once it is gone
    no timer runs on it."""
    _unlink(w, task_id)
    if not gone:
        return
    for session in rows(
        w.db, "select id from session where task_id = ? and ended_at is null", (task_id,)
    ):
        w.update("session", (session["id"],), {"ended_at": w.now})


def set_done(w: Writer, task_id: str, day: str, done: bool) -> None:
    """Ticks a task, and with it the habit it lights."""
    task = live(w, "task", task_id)
    if done:
        other_day = w.db.execute(
            "select 1 from task_done where task_id = ? and day <> ?", (task_id, day)
        ).fetchone()
        if task["repeat_days"] is None and other_day:
            return  # a one-time task is done once
        w.insert("task_done", {"task_id": task_id, "day": day})
    else:
        w.remove("task_done", task_id, day)
    for habit in _lit_by(w, task_id):
        _set_tick(w, habit["id"], day, done)


def add_habit(w: Writer, values: Row) -> Row:
    if w.get("habit", values["id"]) is None and values["task_id"]:
        _repeating(w, values["task_id"])
    habit = w.insert("habit", {**_on_its_days(values), "position": _next_position(w.db)})
    _light_past_days(w, habit)
    return habit


def edit_habit(w: Writer, habit_id: str, values: Row) -> Row:
    before = live(w, "habit", habit_id)
    if values.get("task_id"):
        _repeating(w, values["task_id"])
    habit = w.update("habit", (habit_id,), _on_its_days(values, before))
    if "task_id" in values:
        _light_past_days(w, habit)
    return habit


def _on_its_days(values: Row, before: Row | None = None) -> Row:
    """Set days say how many times a week it is, and all seven are the same as none. They are given
    up for a task, or for another number: that comes from an app that knows no set days yet."""
    days = values.get("repeat_days")
    if days and {**(before or {}), **values}["task_id"]:
        raise NotAllowed("A habit that follows a task has the days of that task.")
    if days:
        return {**values, "per_week": len(days), "repeat_days": days if len(days) < 7 else None}
    if before is None or before["repeat_days"] is None:
        return values
    others = values.get("per_week", before["per_week"]) != before["per_week"]
    return {**values, "repeat_days": None} if others or values.get("task_id") else values


def delete_habit(w: Writer, habit_id: str) -> None:
    w.remove("habit", habit_id)


def set_lit(w: Writer, habit_id: str, day: str, lit: bool) -> None:
    """Ticks a habit. If a task lights it, the task is ticked: there is only one tick."""
    habit = live(w, "habit", habit_id)
    if habit["task_id"]:
        set_done(w, habit["task_id"], day, lit)
    else:
        _set_tick(w, habit_id, day, lit)


def _next_position(db: sqlite3.Connection) -> int:
    """Places of deleted habits are not reused, so no building changes its look."""
    return db.execute("select coalesce(max(position), -1) + 1 from habit").fetchone()[0]


def _set_tick(w: Writer, habit_id: str, day: str, lit: bool) -> None:
    if lit:
        w.insert("habit_tick", {"habit_id": habit_id, "day": day})
    else:
        w.remove("habit_tick", habit_id, day)


def _light_past_days(w: Writer, habit: Row) -> None:
    """A habit given a task also gets the days that task was already done."""
    if habit["task_id"] and not habit["deleted_at"]:
        for done in rows(w.db, "select day from task_done where task_id = ?", (habit["task_id"],)):
            _set_tick(w, habit["id"], done["day"], True)


def _unlink(w: Writer, task_id: str) -> None:
    for habit in _lit_by(w, task_id):
        w.update("habit", (habit["id"],), {"task_id": None})


def _lit_by(w: Writer, task_id: str) -> list[Row]:
    return rows(w.db, "select * from habit where task_id = ? and deleted_at is null", (task_id,))


def live(w: Writer, table: str, row_id: str) -> Row:
    row = w.get(table, row_id)
    if row is None or row["deleted_at"]:
        raise Missing(f"This {table.removeprefix('task_').replace('_', ' ')} was deleted.")
    return row


def check_hours(row: Row, what: str, otherwise: str) -> None:
    if (row["starts_at"] is None) != (row["ends_at"] is None):
        raise NotAllowed(f"{what} has both a start and an end, or {otherwise}.")
    if row["starts_at"] is not None and row["starts_at"] == row["ends_at"]:
        raise NotAllowed(f"{what} cannot end when it starts.")


def _repeating(w: Writer, task_id: str) -> None:
    if live(w, "task", task_id)["repeat_days"] is None:
        raise NotAllowed("Only a repeating task can light a habit.")
