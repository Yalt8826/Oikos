"""The food log. A meal is saved at once and counted later, by an agent or by hand: nothing here
calls a model, so an agent that is down never stops a meal from being logged."""

import base64
import binascii
import sqlite3
from datetime import date
from pathlib import Path
from typing import Any

from .db import Row, Writer, rows
from .street import RECENT, NotAllowed, live

NUMBERS = ("kcal", "protein", "carbs", "fat")
UNCOUNTED: Row = {**dict.fromkeys(NUMBERS), "basis": "", "counted_by": None}
LONGEST_PHOTO = 3 * 1024 * 1024  # the app sends about a tenth of this


def meals(db: sqlite3.Connection, today: date) -> list[dict[str, Any]]:
    """The last two weeks, and whatever still waits from before."""
    found = rows(
        db,
        """select id, day, eaten_at, text, photo, kcal, protein, carbs, fat, basis, counted_by,
                  asked_at, actor
           from meal where deleted_at is null and (day >= ? or counted_by is null)
           order by eaten_at, id""",
        ((today - RECENT).isoformat(),),
    )
    return [{**meal, "photo": bool(meal["photo"])} for meal in found]


def past_days(db: sqlite3.Connection, today: date) -> list[Row]:
    """What was eaten on each day before those that meals() has in full, the newest first. A sum is
    null when nothing is known of it."""
    return rows(
        db,
        """select day, count(*) as meals, sum(counted_by is null) as waiting, sum(kcal) as kcal,
                  sum(protein) as protein, sum(carbs) as carbs
           from meal where deleted_at is null and day < ? group by day order by day desc""",
        ((today - RECENT).isoformat(),),
    )


def add_meal(w: Writer, values: Row, photo: str | None, photos: Path) -> Row:
    existing = w.get("meal", values["id"])
    if existing:
        return existing  # sent again after a lost answer
    if photo is not None:
        _keep(photo, photos / f"{values['id']}.jpg")
    asked = {"photo": int(photo is not None), "asked_at": w.now}
    return w.insert("meal", {**values, **UNCOUNTED, **asked})


def edit_meal(w: Writer, meal_id: str, text: str) -> Row:
    """An estimate of other words no longer holds, so it is asked for again. Numbers typed in by
    hand stay."""
    meal = live(w, "meal", meal_id)
    if text == meal["text"]:
        return meal
    stays = meal["counted_by"] == "human"
    again = {} if stays else {**UNCOUNTED, "asked_at": w.now}
    return w.update("meal", (meal_id,), {"text": text, **again})


def count_meal(w: Writer, meal_id: str, values: Row, *, replace: bool) -> Row:
    """By hand always. By an agent only while it waits: a late answer must not wipe out what was
    typed in meanwhile."""
    meal = live(w, "meal", meal_id)
    if meal["counted_by"] and w.actor != "human" and not replace:
        raise NotAllowed("This meal already has numbers. Replace them only if you were asked to.")
    return w.update("meal", (meal_id,), {**UNCOUNTED, **values, "counted_by": w.actor})


def ask_again(w: Writer, meal_id: str) -> Row:
    live(w, "meal", meal_id)
    return w.update("meal", (meal_id,), {**UNCOUNTED, "asked_at": w.now})


def _keep(photo: str, path: Path) -> None:
    try:
        picture = base64.b64decode(photo, validate=True)
    except binascii.Error:
        raise NotAllowed("That photo arrived broken.") from None
    if not picture.startswith(b"\xff\xd8\xff"):
        raise NotAllowed("A photo has to be a JPEG.")
    if len(picture) > LONGEST_PHOTO:
        raise NotAllowed("That photo is too large.")
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    beside = path.with_suffix(".part")  # so half a photo is never taken for a whole one
    beside.write_bytes(picture)
    beside.replace(path)
