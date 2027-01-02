"""One day in full, for an agent to read. The lists follow the same rules as the app's own
(client/src/street/views.ts), so both always agree on what today holds."""

import sqlite3
from datetime import date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from .activities import activities
from .days import day_of, ends
from .db import Row, rows
from .events import on_day
from .meals import meals, planned
from .notes import notebook


def summary(db: sqlite3.Connection, day: date, now: datetime, zone: ZoneInfo) -> dict[str, Any]:
    ended = ends(db)
    iso, today = day.isoformat(), day_of(now, zone, ended)
    sessions = rows(
        db,
        """select coalesce(first_id, session.id) as id, session.task_id, subject,
                  subtask.name as subtask, started_at, ended_at, note, session.actor
           from session join task on task.id = session.task_id
           left join subtask on subtask.id = subtask_id and subtask.deleted_at is null
           where session.deleted_at is null and task.deleted_at is null and session.day = ?
           order by started_at, session.id""",
        (iso,),
    )
    notes = rows(
        db,
        """select task_note.id, task_note.task_id, session_id, subject, subtask.name as subtask,
                  text, written_at, task_note.actor
           from task_note join task on task.id = task_note.task_id
           left join subtask on subtask.id = subtask_id and subtask.deleted_at is null
           where task_note.deleted_at is null and task.deleted_at is null
           order by written_at, task_note.id""",
    )

    def of_day(written: Row) -> bool:
        return day_of(datetime.fromisoformat(written["written_at"]), zone, ended) == day

    return {
        "day": iso,
        "today": today.isoformat(),
        "ended_at": ended.get(iso),
        "events": on_day(db, day),
        "activities": activities(db, iso),
        "tasks": _tasks(db, day, today),
        "habits": _habits(db, day),
        "sessions": _joined(sessions, now),
        "meals": [meal for meal in meals(db, day) if meal["day"] == iso],
        "planned_meals": planned(db, day, day) if day >= today else [],
        "notes": [note for note in notes if of_day(note)],
        "notebook": [page for page in notebook(db) if of_day(page)],
    }


def worked_on(db: sqlite3.Connection, first: date, last: date) -> dict[str, list[Row]]:
    """Every tick of a task and every session of these days, by the names of what they were for."""
    between = (first.isoformat(), last.isoformat())
    done = rows(
        db,
        """select day, task_id, subject from task_done join task on task.id = task_id
           where deleted_at is null and day between ? and ?
           order by day, task.created_at, task_id""",
        between,
    )
    sessions = rows(
        db,
        """select session.id, first_id, day, session.task_id, subject, subtask.name as subtask,
                  started_at, ended_at
           from session join task on task.id = session.task_id
           left join subtask on subtask.id = subtask_id and subtask.deleted_at is null
           where session.deleted_at is null and task.deleted_at is null and day between ? and ?
           order by started_at, session.id""",
        between,
    )
    return {"done": done, "sessions": sessions}


def _tasks(db: sqlite3.Connection, day: date, today: date) -> list[Row]:
    """In the order they were made, those carried over from before last."""
    iso = day.isoformat()
    fresh: list[Row] = []
    carried: list[Row] = []
    for task in rows(
        db,
        """select id, subject, due, repeat_days, starts_at, ends_at, actor,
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
            if late:
                task |= {"starts_at": None, "ends_at": None}  # that hour is gone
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
        """select id, name, per_week, repeat_days, task_id, actor,
                  exists (select 1 from habit_tick where habit_id = habit.id and day = ?) as done,
                  (select count(*) from habit_tick
                   where habit_id = habit.id and day between ? and ?) as this_week
           from habit where deleted_at is null order by position""",
        (day.isoformat(), monday, sunday),
    )
    return [{**habit, "done": bool(habit["done"])} for habit in habits]


def _joined(parts: list[Row], now: datetime) -> list[Row]:
    """The rounds of a pomodoro as the one session they are. Its breaks are no work."""
    sessions: dict[str, list[Row]] = {}
    for part in parts:
        sessions.setdefault(part["id"], []).append(part)
    return [
        {
            **rounds[0],
            "ended_at": None if running else max(each["ended_at"] for each in rounds),
            "note": "\n".join(each["note"] for each in rounds if each["note"]),
            "minutes": int(sum(_seconds(each, now) for each in rounds) // 60),
            "rounds": len(rounds),
        }
        for rounds in sessions.values()
        for running in [any(each["ended_at"] is None for each in rounds)]
    ]


def _seconds(session: Row, now: datetime) -> float:
    end = datetime.fromisoformat(session["ended_at"]) if session["ended_at"] else now
    return max(0.0, (end - datetime.fromisoformat(session["started_at"])).total_seconds())
