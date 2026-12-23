"""/api/sessions, /api/task-notes and /api/quotes."""

from datetime import date, datetime
from typing import Annotated, Any

from fastapi import APIRouter
from pydantic import AwareDatetime, PlainSerializer, StringConstraints

from . import sessions, street
from .api_street import Body, Id, Today, Write, not_ahead
from .db import timestamp

router = APIRouter()

# Kept as text in UTC, like every other time in the database.
Moment = Annotated[AwareDatetime, PlainSerializer(timestamp)]
MaybeNote = Annotated[str, StringConstraints(strip_whitespace=True, max_length=5000)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]
Saying = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
Author = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]


class NewSession(Body):
    id: Id
    task_id: Id
    day: date
    started_at: Moment
    ended_at: Moment | None = None
    note: MaybeNote = ""


class SessionEdit(Body):
    ended_at: Moment = datetime.max
    note: MaybeNote = ""


class NewNote(Body):
    id: Id
    task_id: Id
    text: Note
    written_at: Moment


class NoteEdit(Body):
    text: Note


class NewQuote(Body):
    id: Id
    text: Saying
    author: Author = ""
    day: date


class QuoteEdit(Body):
    text: Saying = ""
    author: Author = ""


@router.post("/sessions")
def add_session(body: NewSession, today: Today, w: Write) -> dict[str, Any]:
    return sessions.add_session(w, {**body.model_dump(), "day": not_ahead(body.day, today)})


@router.patch("/sessions/{session_id}")
def edit_session(session_id: str, body: SessionEdit, w: Write) -> dict[str, Any]:
    return sessions.edit_session(w, session_id, body.model_dump(exclude_unset=True))


@router.delete("/sessions/{session_id}")
def delete_session(session_id: str, w: Write) -> dict[str, Any]:
    w.remove("session", session_id)
    return {}


@router.post("/task-notes")
def add_note(body: NewNote, w: Write) -> dict[str, Any]:
    return sessions.add_note(w, body.model_dump())


@router.patch("/task-notes/{note_id}")
def edit_note(note_id: str, body: NoteEdit, w: Write) -> dict[str, Any]:
    return sessions.edit_note(w, note_id, body.model_dump())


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
