"""/api/notes: the notebook. Notes on a task are in api_sessions.py."""

from typing import Annotated, Any

from fastapi import APIRouter
from pydantic import StringConstraints

from . import street
from .api_sessions import Moment
from .api_street import Body, Id, Write

router = APIRouter()

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10_000)]


class NewNote(Body):
    id: Id
    text: Text
    written_at: Moment


class NoteEdit(Body):
    text: Text


@router.post("/notes")
def add_note(body: NewNote, w: Write) -> dict[str, Any]:
    return w.insert("note", body.model_dump())


@router.patch("/notes/{note_id}")
def edit_note(note_id: str, body: NoteEdit, w: Write) -> dict[str, Any]:
    street.live(w, "note", note_id)
    return w.update("note", (note_id,), body.model_dump())


@router.delete("/notes/{note_id}")
def delete_note(note_id: str, w: Write) -> dict[str, Any]:
    w.remove("note", note_id)
    return {}
