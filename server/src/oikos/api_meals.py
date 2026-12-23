"""/api/meals."""

from datetime import date
from pathlib import Path
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from pydantic import Field, StringConstraints

from . import meals
from .api_sessions import Moment
from .api_street import Body, Id, Today, Write, not_ahead
from .db import row_at
from .request import Actor, Db

router = APIRouter()

Eaten = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
Basis = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Kcal = Annotated[int, Field(ge=0, le=20_000)]
Grams = Annotated[int, Field(ge=0, le=2000)]
# Base64 is a third longer than the picture.
Photo = Annotated[str, StringConstraints(max_length=meals.LONGEST_PHOTO * 4 // 3 + 4)]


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


@router.post("/meals")
def add_meal(body: NewMeal, today: Today, w: Write, photos: Photos) -> dict[str, Any]:
    values = {**body.model_dump(exclude={"photo"}), "day": not_ahead(body.day, today)}
    return meals.add_meal(w, values, body.photo, photos)


@router.patch("/meals/{meal_id}")
def edit_meal(meal_id: str, body: MealEdit, w: Write) -> dict[str, Any]:
    return meals.edit_meal(w, meal_id, body.text)


@router.put("/meals/{meal_id}/count")
def count_meal(meal_id: str, body: Count, w: Write) -> dict[str, Any]:
    return meals.count_meal(w, meal_id, body.model_dump(exclude={"replace"}), replace=body.replace)


@router.post("/meals/{meal_id}/ask")
def ask_again(meal_id: str, w: Write) -> dict[str, Any]:
    return meals.ask_again(w, meal_id)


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
