"""/api/subtasks, /api/sessions, /api/task-notes and /api/quotes."""

from datetime import date, datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter
from pydantic import AwareDatetime, PlainSerializer, StringConstraints

from . import sessions, street
from .api_street import Body, Id, Subject, Today, Write, not_ahead
from .db import timestamp

router = APIRouter()

# Kept as text in UTC, like every other time in the database.
Moment = Annotated[AwareDatetime, PlainSerializer(timestamp)]
MaybeNote = Annotated[str, StringConstraints(strip_whitespace=True, max_length=5000)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]
Saying = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
Author = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]


class NewSubtask(Body):
    id: Id
    task_id: Id
    name: Subject


class SubtaskEdit(Body):
    name: Subject = ""
    done_on: date | None = None  # null takes the tick away


class NewSession(Body):
    id: Id
    task_id: Id
    subtask_id: Id | None = None
    first_id: Id | None = None  # for a round after the first: the session it goes on with
    kind: Literal["pomodoro"] | None = None  # null for one that runs until it is stopped
    day: date
    started_at: Moment
    ended_at: Moment | None = None
    note: MaybeNote = ""


class SessionEdit(Body):
    subtask_id: Id | None = None
    day: date = date.max
    started_at: Moment = datetime.max
    ended_at: Moment = datetime.max
    note: MaybeNote = ""


class NewNote(Body):
    id: Id
    task_id: Id
    subtask_id: Id | None = None
    session_id: Id | None = None
    text: Note
    written_at: Moment


class NoteEdit(Body):
    text: Note = ""
    subtask_id: Id | None = None


class NewQuote(Body):
    id: Id
    text: Saying
    author: Author = ""
    day: date


class QuoteEdit(Body):
    text: Saying = ""
    author: Author = ""


@router.post("/subtasks")
def add_subtask(body: NewSubtask, w: Write) -> dict[str, Any]:
    return sessions.add_subtask(w, body.model_dump())


@router.patch("/subtasks/{subtask_id}")
def edit_subtask(subtask_id: str, body: SubtaskEdit, today: Today, w: Write) -> dict[str, Any]:
    values = body.model_dump(exclude_unset=True)
    if body.done_on:
        values["done_on"] = not_ahead(body.done_on, today)
    return sessions.edit_subtask(w, subtask_id, values)


@router.delete("/subtasks/{subtask_id}")
def delete_subtask(subtask_id: str, w: Write) -> dict[str, Any]:
    """Its sessions and notes stay with the task."""
    w.remove("subtask", subtask_id)
    return {}


@router.post("/sessions")
def add_session(body: NewSession, today: Today, w: Write) -> dict[str, Any]:
    return sessions.add_session(w, {**body.model_dump(), "day": not_ahead(body.day, today)})


@router.patch("/sessions/{session_id}")
def edit_session(session_id: str, body: SessionEdit, today: Today, w: Write) -> dict[str, Any]:
    values = body.model_dump(exclude_unset=True)
    if "day" in values:
        values["day"] = not_ahead(body.day, today)
    return sessions.edit_session(w, session_id, values)


@router.delete("/sessions/{session_id}")
def delete_session(session_id: str, w: Write) -> dict[str, Any]:
    sessions.delete_session(w, session_id)
    return {}


@router.post("/task-notes")
def add_note(body: NewNote, w: Write) -> dict[str, Any]:
    return sessions.add_note(w, body.model_dump())


@router.patch("/task-notes/{note_id}")
def edit_note(note_id: str, body: NoteEdit, w: Write) -> dict[str, Any]:
    return sessions.edit_note(w, note_id, body.model_dump(exclude_unset=True))


@router.delete("/task-notes/{note_id}")
def delete_note(note_id: str, w: Write) -> dict[str, Any]:
    w.remove("task_note", note_id)
    return {}


@router.post("/quotes")
def add_quote(body: NewQuote, today: Today, w: Write) -> dict[str, Any]:
    return w.insert("quote", {**body.model_dump(), "day": not_ahead(body.day, today)})


@router.patch("/quotes/{quote_id}")
def edit_quote(quote_id: str, body: QuoteEdit, w: Write) -> dict[str, Any]:
    street.live(w, "quote", quote_id)
    return w.update("quote", (quote_id,), body.model_dump(exclude_unset=True))


@router.delete("/quotes/{quote_id}")
def delete_quote(quote_id: str, w: Write) -> dict[str, Any]:
    w.remove("quote", quote_id)
    return {}
