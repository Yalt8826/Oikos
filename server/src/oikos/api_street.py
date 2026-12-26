"""/api/state, /api/tasks and /api/habits."""

from collections.abc import Iterator
from datetime import date, timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
)

from . import activities, days, events, history, meals, notes, street
from .db import UndoRefused, Writer, write
from .request import Actor, Db, Now

router = APIRouter()

Id = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]{8,64}$")]
Subject = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
PerWeek = Annotated[int, Field(ge=1, le=7)]


def _in_order(days: str) -> str:
    return "".join(sorted(set(days)))


# Weekdays as digits, Monday 0.
Weekdays = Annotated[str, StringConstraints(pattern=r"^[0-6]{1,7}$"), AfterValidator(_in_order)]


Clock = Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


class NewTask(Body):
    id: Id
    subject: Subject
    due: date
    repeat_days: Weekdays | None = None
    starts_at: Clock | None = None
    ends_at: Clock | None = None


class TaskEdit(Body):
    subject: Subject = ""
    due: date = date.min
    repeat_days: Weekdays | None = None
    starts_at: Clock | None = None
    ends_at: Clock | None = None


class NewHabit(Body):
    id: Id
    name: Name
    per_week: PerWeek
    repeat_days: Weekdays | None = None
    task_id: Id | None = None


class HabitEdit(Body):
    name: Name = ""
    per_week: PerWeek = 7
    repeat_days: Weekdays | None = None
    task_id: Id | None = None


class DayEnd(Body):
    ended_at: AwareDatetime


def today(request: Request, db: Db, now: Now) -> date:
    return days.day_of(now, request.app.state.settings.zone, days.ends(db))


Today = Annotated[date, Depends(today)]


def not_ahead(day: date, today: Today) -> str:
    # The phone decides the day. One day of slack, for a phone in another time zone.
    if day > today + timedelta(days=1):
        raise HTTPException(422, "That day has not come yet.")
    return day.isoformat()


Day = Annotated[str, Depends(not_ahead)]


def writer(db: Db, actor: Actor, now: Now, response: Response) -> Iterator[Writer]:
    try:
        with write(db, actor, now) as w:
            response.headers["Oikos-Change"] = w.action  # what /api/changes calls it, for undo
            yield w
    except street.Missing as error:
        raise HTTPException(404, str(error)) from None
    except UndoRefused as error:
        raise HTTPException(409, str(error)) from None
    except street.NotAllowed as error:
        raise HTTPException(422, str(error)) from None


# "function": the write is saved, or has failed, before the answer goes out.
Write = Annotated[Writer, Depends(writer, scope="function")]


@router.get("/state")
def state(request: Request, db: Db, actor: Actor, today: Today, now: Now) -> dict[str, Any]:
    zone = request.app.state.settings.zone
    by_agents = history.changes(db, now, zone, agents_only=True)
    return {
        **street.everything(db, today),
        "day_ends": days.listed(db),
        "events": events.events(db),
        "activities": activities.activities(db),
        "notebook": notes.notebook(db),
        "meals": meals.meals(db, today),
        "planned_meals": meals.planned(db, today),
        "food_days": meals.past_days(db, today),
        "changes": by_agents,
    }


@router.put("/days/{day}/end")
def end_day(day: Day, body: DayEnd, request: Request, w: Write) -> dict[str, Any]:
    """The next day begins at once. There is no way back."""
    return days.end_day(w, day, body.ended_at, request.app.state.settings.zone)


@router.post("/tasks")
def add_task(body: NewTask, w: Write) -> dict[str, Any]:
    return street.add_task(w, body.model_dump(mode="json"))


@router.patch("/tasks/{task_id}")
def edit_task(task_id: str, body: TaskEdit, w: Write) -> dict[str, Any]:
    return street.edit_task(w, task_id, body.model_dump(mode="json", exclude_unset=True))


@router.delete("/tasks/{task_id}")
def delete_task(task_id: str, w: Write) -> dict[str, Any]:
    street.delete_task(w, task_id)
    return {}


@router.put("/tasks/{task_id}/done/{day}")
def tick_task(task_id: str, day: Day, w: Write) -> dict[str, Any]:
    street.set_done(w, task_id, day, True)
    return {}


@router.delete("/tasks/{task_id}/done/{day}")
def untick_task(task_id: str, day: Day, w: Write) -> dict[str, Any]:
    street.set_done(w, task_id, day, False)
    return {}


@router.post("/habits")
def add_habit(body: NewHabit, w: Write) -> dict[str, Any]:
    return street.add_habit(w, body.model_dump(mode="json"))


@router.patch("/habits/{habit_id}")
def edit_habit(habit_id: str, body: HabitEdit, w: Write) -> dict[str, Any]:
    return street.edit_habit(w, habit_id, body.model_dump(mode="json", exclude_unset=True))


@router.delete("/habits/{habit_id}")
def delete_habit(habit_id: str, w: Write) -> dict[str, Any]:
    street.delete_habit(w, habit_id)
    return {}


@router.put("/habits/{habit_id}/ticks/{day}")
def tick_habit(habit_id: str, day: Day, w: Write) -> dict[str, Any]:
    street.set_lit(w, habit_id, day, True)
    return {}


@router.delete("/habits/{habit_id}/ticks/{day}")
def untick_habit(habit_id: str, day: Day, w: Write) -> dict[str, Any]:
    street.set_lit(w, habit_id, day, False)
    return {}
