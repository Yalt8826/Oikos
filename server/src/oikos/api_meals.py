"""/api/meals."""

import logging
from collections.abc import Callable
from datetime import date
from pathlib import Path
from typing import Annotated, Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from pydantic import Field, StringConstraints

from . import meals, photos
from .api_sessions import Moment
from .api_street import Body, Id, Today, Write, not_ahead
from .db import Row, row_at
from .request import Actor, Db

router = APIRouter()
log = logging.getLogger(__name__)

Eaten = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
Basis = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Kcal = Annotated[int, Field(ge=0, le=20_000)]
Grams = Annotated[int, Field(ge=0, le=2000)]
# Base64 is a third longer than the picture.
Photo = Annotated[str, StringConstraints(max_length=photos.LONGEST * 4 // 3 + 4)]


class NewMeal(Body):
    id: Id
    day: date
    eaten_at: Moment
    text: Eaten
    photo: Photo | None = None


class MealEdit(Body):
    text: Eaten


class Count(Body):
    kcal: Kcal
    protein: Grams | None = None
    carbs: Grams | None = None
    fat: Grams | None = None
    basis: Basis = ""
    replace: bool = False


def photo_dir(request: Request) -> Path:
    return request.app.state.settings.photo_dir


Photos = Annotated[Path, Depends(photo_dir)]


def waker(request: Request, tasks: BackgroundTasks, actor: Actor) -> Callable[[Row], Row]:
    """Asks for an estimate of a meal that needs one, as soon as it is saved. An agent that logs a
    meal for someone estimates it as well, so that wakes nobody."""

    def wake(meal: Row) -> Row:
        if meal["counted_by"] is None and actor == "human":
            tasks.add_task(_leave_flag, request.app.state.settings.meal_flag)
        return meal

    return wake


def _leave_flag(flag: Path) -> None:
    try:
        flag.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        flag.touch()
    except OSError:
        log.exception("Nobody could be asked for an estimate")  # the meal itself is saved


Wake = Annotated[Callable[[Row], Row], Depends(waker)]


@router.post("/meals")
def add_meal(body: NewMeal, today: Today, w: Write, photos: Photos, wake: Wake) -> dict[str, Any]:
    values = {**body.model_dump(exclude={"photo"}), "day": not_ahead(body.day, today)}
    return wake(meals.add_meal(w, values, body.photo, photos))


@router.patch("/meals/{meal_id}")
def edit_meal(meal_id: str, body: MealEdit, w: Write, wake: Wake) -> dict[str, Any]:
    return wake(meals.edit_meal(w, meal_id, body.text))


@router.put("/meals/{meal_id}/count")
def count_meal(meal_id: str, body: Count, w: Write) -> dict[str, Any]:
    return meals.count_meal(w, meal_id, body.model_dump(exclude={"replace"}), replace=body.replace)


@router.post("/meals/{meal_id}/ask")
def ask_again(meal_id: str, w: Write, wake: Wake) -> dict[str, Any]:
    return wake(meals.ask_again(w, meal_id))


@router.delete("/meals/{meal_id}")
def delete_meal(meal_id: str, w: Write) -> dict[str, Any]:
    w.remove("meal", meal_id)
    return {}


@router.get("/meals/{meal_id}/photo")
def photo(meal_id: str, db: Db, actor: Actor, photos: Photos) -> FileResponse:
    meal = row_at(db, "meal", meal_id)
    # The name comes from the row, never from the address.
    path = photos / f"{meal['id']}.jpg" if meal and meal["photo"] else None
    if path is None or meal["deleted_at"] or not path.is_file():
        raise HTTPException(404, "There is no photo of this meal.")
    return FileResponse(path, media_type="image/jpeg")
