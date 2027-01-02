"""Subtasks, timers and notes of tasks. A repeating task keeps all it ever had.

The rounds of a pomodoro are one session (docs/adr/016): each is a row with its own times, and all
but the first say which one that is. A note or a subtask given to one of them is for all."""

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
    if values["first_id"]:
        values = {**values, **_as_a_round(w, values)}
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
    """The times are those of this round. The note and the subtask belong to the whole session."""
    session = live(w, "session", session_id)
    _is_its_subtask(w, session["task_id"], values.get("subtask_id"))
    _in_order({**session, **values})
    times = {name: value for name, value in values.items() if name not in ("note", "subtask_id")}
    w.update("session", (session_id,), times)
    first, *others = _rounds(w, session)
    if "note" in values:
        w.update("session", (first,), {"note": values["note"]})
    if "subtask_id" in values:
        step = {"subtask_id": values["subtask_id"]}
        for each in (first, *others):
            w.update("session", (each,), step)
        for note in rows(
            w.db,
            "select id from task_note where session_id = ? and deleted_at is null",
            (session["first_id"] or session_id,),
        ):
            w.update("task_note", (note["id"],), step)
    return live(w, "session", session_id)


def delete_session(w: Writer, session_id: str) -> None:
    """The first round takes the others along. Notes that belong to it stay with the task."""
    session = w.get("session", session_id)
    w.remove("session", session_id)
    if session and session["first_id"] is None:
        for each in _rounds(w, session):
            w.remove("session", each)


def add_note(w: Writer, values: Row) -> Row:
    live(w, "task", values["task_id"])
    _is_its_subtask(w, values["task_id"], values["subtask_id"])
    if values["session_id"]:
        first = _first(w, values["session_id"], values["task_id"])
        step = values["subtask_id"] or first["subtask_id"]
        values = {**values, "session_id": first["id"], "subtask_id": step}
    return w.insert("task_note", values)


def edit_note(w: Writer, note_id: str, values: Row) -> Row:
    note = live(w, "task_note", note_id)
    _is_its_subtask(w, note["task_id"], values.get("subtask_id"))
    return w.update("task_note", (note_id,), values)


def _first(w: Writer, session_id: str, task_id: str) -> Row:
    """The first round of the session that this one is in. It may have been deleted meanwhile."""
    session = w.get("session", session_id)
    if session is None:
        raise Missing("There is no such session.")
    if session["task_id"] != task_id:
        raise NotAllowed("That session is on another task.")
    return w.get("session", session["first_id"]) if session["first_id"] else session


def _as_a_round(w: Writer, values: Row) -> Row:
    if values["note"]:
        raise NotAllowed("The note of a session is on its first round.")
    first = _first(w, values["first_id"], values["task_id"])
    return {"first_id": first["id"], "subtask_id": first["subtask_id"], "kind": "pomodoro"}


def _rounds(w: Writer, session: Row) -> list[str]:
    """All rounds of its session that are left, the one with the note in front."""
    first = session["first_id"] or session["id"]
    found = rows(
        w.db,
        """select id from session where (id = ? or first_id = ?) and deleted_at is null
           order by first_id is not null, started_at, id""",
        (first, first),
    )
    return [row["id"] for row in found]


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
