"""The notebook: notes that belong to no task, with their tags and photos."""

import json
import sqlite3
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from . import photos
from .db import Row, Writer, rows
from .street import NotAllowed, live


def notebook(db: sqlite3.Connection) -> list[dict[str, Any]]:
    """Every note, the oldest first."""
    found = rows(
        db,
        """select id, text, tags, photo, written_at, actor from note
           where deleted_at is null order by written_at, id""",
    )
    return [{**note, "tags": tags_of(note), "photo": bool(note["photo"])} for note in found]


def tags_of(note: Row) -> list[str]:
    return json.loads(note.get("tags") or "[]")


def photo_of(photo_dir: Path, note_id: str) -> Path:
    # Not beside the meals' own: an id is only known to be unique among notes.
    return photo_dir / "notes" / f"{note_id}.jpg"


def add_note(w: Writer, values: Row, photo: str | None, photo_dir: Path) -> Row:
    existing = w.get("note", values["id"])
    if existing:
        return existing  # sent again after a lost answer
    if photo is not None:
        photos.keep(photo, photo_of(photo_dir, values["id"]))
    tags = _kept(w.db, values["tags"])
    return w.insert("note", {**values, "tags": tags, "photo": 1 if photo is not None else None})


def edit_note(w: Writer, note_id: str, change: Row, photo: str | None, photo_dir: Path) -> Row:
    """A photo can be added later, but is never replaced: the apps keep the one they have seen."""
    note = live(w, "note", note_id)
    if photo is not None:
        path = photo_of(photo_dir, note_id)
        if not note["photo"]:
            photos.keep(photo, path)
        elif path.read_bytes() != photos.read(photo):  # the same one: sent again
            raise NotAllowed("This note already has a photo.")
        change = {**change, "photo": 1}
    if "tags" in change:
        change = {**change, "tags": _kept(w.db, change["tags"])}
    return w.update("note", (note_id,), change)


def _kept(db: sqlite3.Connection, tags: Iterable[str]) -> str | None:
    """Each tag once, spelled as it already is on other notes: 'dsa' joins 'DSA'."""
    known = {tag.casefold(): tag for note in notebook(db) for tag in note["tags"]}
    once: dict[str, str] = {}
    for tag in tags:
        once.setdefault(tag.casefold(), known.get(tag.casefold(), tag))
    return json.dumps(list(once.values()), ensure_ascii=False) if once else None
