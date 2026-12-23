"""One day in full, for an agent to read. The lists follow the same rules as the app's own
(client/src/street/views.ts), so both always agree on what today holds."""

import sqlite3
from datetime import date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from .days import day_of
from .db import Row, rows
from .meals import meals


def summary(db: sqlite3.Connection, day: date, now: datetime, zone: ZoneInfo) -> dict[str, Any]:
    iso, today = day.isoformat(), day_of(now, zone)
    sessions = [
        {**session, "minutes": _minutes(session, now)}
        for session in rows(
            db,
            """select session.id, session.task_id, subject, subtask.name as subtask, started_at,
                      ended_at, note, session.actor
               from session join task on task.id = session.task_id
               left join subtask on subtask.id = subtask_id and subtask.deleted_at is null
               where session.deleted_at is null and task.deleted_at is null and session.day = ?
               order by started_at, session.id""",
            (iso,),
        )
    ]
    notes = rows(
        db,
        """select task_note.id, task_note.task_id, subject, subtask.name as subtask, text,
                  written_at, task_note.actor
           from task_note join task on task.id = task_note.task_id
           left join subtask on subtask.id = subtask_id and subtask.deleted_at is null
           where task_note.deleted_at is null and task.deleted_at is null
           order by written_at, task_note.id""",
    )
    pages = rows(
        db,
        """select id, text, written_at, actor from note
           where deleted_at is null order by written_at, id""",
    )

    def of_day(written: Row) -> bool:
        return day_of(datetime.fromisoformat(written["written_at"]), zone) == day

    return {
        "day": iso,
        "today": today.isoformat(),
        "tasks": _tasks(db, day, today),
        "habits": _habits(db, day),
        "sessions": sessions,
        "meals": [meal for meal in meals(db, day) if meal["day"] == iso],
        "notes": [note for note in notes if of_day(note)],
        "notebook": [page for page in pages if of_day(page)],
    }


def _tasks(db: sqlite3.Connection, day: date, today: date) -> list[Row]:
    """In the order they were made, those carried over from before last."""
    iso = day.isoformat()
    fresh: list[Row] = []
    carried: list[Row] = []
    for task in rows(
        db,
        """select id, subject, due, repeat_days, actor,
                  exists (select 1 from task_done where task_id = task.id and day = ?) as done,
                  exists (select 1 from task_done where task_id = task.id and day < ?) as earlier
           from task where deleted_at is null order by created_at, id""",
        (iso, iso),
    ):
        done, earlier = bool(task.pop("done")), task.pop("earlier")
        if task["repeat_days"] is not None:
            falls = task["due"] <= iso and str(day.weekday()) in task["repeat_days"]
        elif day > today:
            falls = task["due"] == iso and not earlier  # not known yet what will be carried over
        else:
            falls = task["due"] <= iso and not earlier
        if done or falls:
            late = task["repeat_days"] is None and task["due"] < iso
            (carried if late else fresh).append({**task, "done": done, "carried_over": late})
    listed = fresh + carried
    for task in listed:
        task["subtasks"] = rows(
            db,
            """select id, name, done_on is not null as done from subtask
               where task_id = ? and deleted_at is null order by position, id""",
            (task["id"],),
        )
    return listed


def _habits(db: sqlite3.Connection, day: date) -> list[Row]:
    monday = (day - timedelta(days=day.weekday())).isoformat()
    sunday = (day + timedelta(days=6 - day.weekday())).isoformat()
    habits = rows(
        db,
        """select id, name, per_week, task_id, actor,
                  exists (select 1 from habit_tick where habit_id = habit.id and day = ?) as done,
                  (select count(*) from habit_tick
                   where habit_id = habit.id and day between ? and ?) as this_week
           from habit where deleted_at is null order by position""",
        (day.isoformat(), monday, sunday),
    )
    return [{**habit, "done": bool(habit["done"])} for habit in habits]


def _minutes(session: Row, now: datetime) -> int:
    end = datetime.fromisoformat(session["ended_at"]) if session["ended_at"] else now
    return max(0, int((end - datetime.fromisoformat(session["started_at"])).total_seconds() // 60))
