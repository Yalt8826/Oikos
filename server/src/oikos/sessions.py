"""Timers and notes on tasks. A repeating task keeps those of every day it was worked on."""

from .db import Row, Writer, rows
from .street import NotAllowed, live


def add_session(w: Writer, values: Row) -> Row:
    """Starts a timer, or adds a finished session. Only one timer runs at a time: of two, the one
    that began first ends where the other begins."""
    existing = w.get("session", values["id"])
    if existing:
        return existing  # sent again after a lost answer; other timers may have started since
    live(w, "task", values["task_id"])
    _in_order(values)
    if values["ended_at"] is None:
        for other in rows(
            w.db, "select * from session where ended_at is null and deleted_at is null"
        ):
            if other["started_at"] <= values["started_at"]:
                w.update("session", (other["id"],), {"ended_at": values["started_at"]})
            else:
                values = {**values, "ended_at": other["started_at"]}
    return w.insert("session", values)


def edit_session(w: Writer, session_id: str, values: Row) -> Row:
    _in_order({**live(w, "session", session_id), **values})
    return w.update("session", (session_id,), values)


def add_note(w: Writer, values: Row) -> Row:
    live(w, "task", values["task_id"])
    return w.insert("task_note", values)


def edit_note(w: Writer, note_id: str, values: Row) -> Row:
    live(w, "task_note", note_id)
    return w.update("task_note", (note_id,), values)


def _in_order(session: Row) -> None:
    if session["ended_at"] is not None and session["ended_at"] < session["started_at"]:
        raise NotAllowed("A session cannot end before it starts.")
