"""/api/activities"""

from datetime import date
from typing import Any, Literal

from fastapi import APIRouter

from . import activities
from .api_events import Clock, Place
from .api_street import Body, Id, Subject, Today, Write, not_ahead

router = APIRouter()

Kind = Literal["watched", "played", "trained", "other"]


class NewActivity(Body):
    id: Id
    kind: Kind
    title: Subject
    day: date
    starts_at: Clock | None = None
    ends_at: Clock | None = None
    place: Place = ""


class ActivityEdit(Body):
    """What is left out stays as it is."""

    kind: Kind = "other"
    title: Subject = ""
    day: date = date.min
    starts_at: Clock | None = None
    ends_at: Clock | None = None
    place: Place = ""


@router.post("/activities")
def add_activity(body: NewActivity, today: Today, w: Write) -> dict[str, Any]:
    not_ahead(body.day, today)
    return activities.add_activity(w, body.model_dump(mode="json"))


@router.patch("/activities/{activity_id}")
def edit_activity(activity_id: str, body: ActivityEdit, today: Today, w: Write) -> dict[str, Any]:
    not_ahead(body.day, today)
    return activities.edit_activity(
        w, activity_id, body.model_dump(mode="json", exclude_unset=True)
    )


@router.delete("/activities/{activity_id}")
def delete_activity(activity_id: str, w: Write) -> dict[str, Any]:
    w.remove("activity", activity_id)
    return {}
