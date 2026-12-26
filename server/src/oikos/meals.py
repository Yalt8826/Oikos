"""The food log. A meal is saved at once and counted later, by an agent or by hand: nothing here
calls a model, so an agent that is down never stops a meal from being logged."""

import sqlite3
from datetime import date
from pathlib import Path
from typing import Any

from .db import Row, Writer, rows
from .photos import keep
from .street import RECENT, Missing, NotAllowed, live

NUMBERS = ("kcal", "protein", "carbs", "fat")
UNCOUNTED: Row = {**dict.fromkeys(NUMBERS), "basis": "", "counted_by": None}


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
        keep(photo, photos / f"{values['id']}.jpg")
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


def planned(db: sqlite3.Connection, first: date, last: date | None = None) -> list[Row]:
    """What is to be eaten from one day on, or until another. What was not eaten on its day is no
    longer planned: only what was eaten is remembered."""
    return rows(
        db,
        """select id, day, at, text, actor from planned_meal
           where deleted_at is null and day >= ? and coalesce(day <= ?, true)
           order by day, at is null, at < '04:00', at, created_at, id""",
        (first.isoformat(), last and last.isoformat()),
    )


def eat(w: Writer, plan_id: str, values: Row) -> Row:
    """It becomes a meal with the same id, so eaten twice, or on two devices, it is one. It counts
    also when the plan was deleted before the phone could say so."""
    plan, meal = w.get("planned_meal", plan_id), w.get("meal", plan_id)
    if plan is None:
        raise Missing("There is no such planned meal.")
    if meal and (plan["deleted_at"] or not meal["deleted_at"]):
        return meal
    eaten = {**values, "text": plan["text"], **UNCOUNTED, "photo": 0, "asked_at": w.now}
    if meal:  # that it was eaten had been taken back
        meal = w.update("meal", (plan_id,), {**eaten, "deleted_at": None})
    else:
        meal = w.insert("meal", {"id": plan_id, **eaten})
    w.remove("planned_meal", plan_id)
    return meal
