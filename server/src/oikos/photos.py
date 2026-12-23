"""Pictures are files beside the database, named after the row they belong to."""

import base64
import binascii
from pathlib import Path

from .street import NotAllowed

LONGEST = 3 * 1024 * 1024  # the app sends a third of this at most


def read(photo: str) -> bytes:
    """Photo: a JPEG as base64."""
    try:
        picture = base64.b64decode(photo, validate=True)
    except binascii.Error:
        raise NotAllowed("That photo arrived broken.") from None
    if not picture.startswith(b"\xff\xd8\xff"):
        raise NotAllowed("A photo has to be a JPEG.")
    if len(picture) > LONGEST:
        raise NotAllowed("That photo is too large.")
    return picture


def keep(photo: str, path: Path) -> None:
    picture = read(photo)
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    beside = path.with_suffix(".part")  # so half a photo is never taken for a whole one
    beside.write_bytes(picture)
    beside.replace(path)
