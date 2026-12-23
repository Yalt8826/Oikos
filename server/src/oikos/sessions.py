"""Subtasks, timers and notes of tasks. A repeating task keeps all it ever had."""

from .db import Row, Writer, rows
from .street import Missing, NotAllowed, live


def add_subtask(w: Writer, values: Row) -> Row:
    if w.get("subtask", values["id"]) is None:
        live(w, "task", values["task_id"])
    last = w.db.execute(
        "select coalesce(max(position), 0) from subtask where task_id = ?", (values["task_id"],)
    ).fetchone()[0]
    return w.insert("subtask", {**values, "position": last + 1, "done_on": None})


def edit_subtask(w: Writer, subtask_id: str, values: Row) -> Row:
    live(w, "subtask", subtask_id)
    return w.update("subtask", (subtask_id,), values)


def add_session(w: Writer, values: Row) -> Row:
    """Starts a timer, or adds a finished session. Only one timer runs at a time: of two, the one
    that began first ends where the other begins."""
    existing = w.get("session", values["id"])
    if existing:
        return existing  # sent again after a lost answer; other timers may have started since
    live(w, "task", values["task_id"])
    _is_its_subtask(w, values["task_id"], values["subtask_id"])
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
    session = live(w, "session", session_id)
    _is_its_subtask(w, session["task_id"], values.get("subtask_id"))
    _in_order({**session, **values})
    return w.update("session", (session_id,), values)


def add_note(w: Writer, values: Row) -> Row:
    live(w, "task", values["task_id"])
    _is_its_subtask(w, values["task_id"], values["subtask_id"])
    return w.insert("task_note", values)


def edit_note(w: Writer, note_id: str, values: Row) -> Row:
    note = live(w, "task_note", note_id)
    _is_its_subtask(w, note["task_id"], values.get("subtask_id"))
    return w.update("task_note", (note_id,), values)


def _is_its_subtask(w: Writer, task_id: str, subtask_id: str | None) -> None:
    """One that was deleted meanwhile is fine: the work is worth keeping, and the link comes back if
    the subtask does."""
    if subtask_id is None:
        return
    subtask = w.get("subtask", subtask_id)
    if subtask is None:
        raise Missing("There is no such subtask.")
    if subtask["task_id"] != task_id:
        raise NotAllowed("That subtask belongs to another task.")


def _in_order(session: Row) -> None:
    if session["ended_at"] is not None and session["ended_at"] < session["started_at"]:
        raise NotAllowed("A session cannot end before it starts.")
