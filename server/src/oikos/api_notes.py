"""/api/notes: the notebook. Notes on a task are in api_sessions.py."""

from typing import Annotated, Any

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import Field, StringConstraints

from . import notes
from .api_meals import Photo, Photos
from .api_sessions import Moment
from .api_street import Body, Id, Write
from .db import row_at
from .request import Actor, Db

router = APIRouter()

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10_000)]
Tag = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=30, pattern=r"^[^#,\r\n]+$"),
]
Tags = Annotated[list[Tag], Field(max_length=10)]


class NewNote(Body):
    id: Id
    text: Text
    written_at: Moment
    tags: Tags = Field(default_factory=list)
    photo: Photo | None = None


class NoteEdit(Body):
    """What is left out stays as it is."""

    text: Text = ""
    tags: Tags = Field(default_factory=list)
    photo: Photo | None = None


@router.post("/notes")
def add_note(body: NewNote, w: Write, photos: Photos) -> dict[str, Any]:
    return notes.add_note(w, body.model_dump(exclude={"photo"}), body.photo, photos)


@router.patch("/notes/{note_id}")
def edit_note(note_id: str, body: NoteEdit, w: Write, photos: Photos) -> dict[str, Any]:
    change = body.model_dump(exclude_unset=True, exclude={"photo"})
    return notes.edit_note(w, note_id, change, body.photo, photos)


@router.delete("/notes/{note_id}")
def delete_note(note_id: str, w: Write) -> dict[str, Any]:
    w.remove("note", note_id)
    return {}


@router.get("/notes/{note_id}/photo")
def photo(note_id: str, db: Db, actor: Actor, photos: Photos) -> FileResponse:
    note = row_at(db, "note", note_id)
    # The name comes from the row, never from the address.
    path = notes.photo_of(photos, note["id"]) if note and note["photo"] else None
    if path is None or note["deleted_at"] or not path.is_file():
        raise HTTPException(404, "There is no photo with this note.")
    return FileResponse(path, media_type="image/jpeg")
