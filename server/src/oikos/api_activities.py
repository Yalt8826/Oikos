"""/api/activities"""

from datetime import date
from typing import Annotated, Any, Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Request

from . import activities
from .api_events import Clock, Place
from .api_street import Body, Id, Subject, Today, Write, not_ahead

router = APIRouter()


def zone(request: Request) -> ZoneInfo:
    return request.app.state.settings.zone


Zone = Annotated[ZoneInfo, Depends(zone)]

Kind = Literal["watched", "played", "trained", "other"]


class NewActivity(Body):
    id: Id
    kind: Kind
    title: Subject
    day: date
    starts_at: Clock | None = None
    ends_at: Clock | None = None
    place: Place = ""
    habit_id: Id | None = None


class ActivityEdit(Body):
    """What is left out stays as it is."""

    kind: Kind = "other"
    title: Subject = ""
    day: date = date.min
    starts_at: Clock | None = None
    ends_at: Clock | None = None
    place: Place = ""
    habit_id: Id | None = None


@router.post("/activities")
def add_activity(body: NewActivity, today: Today, zone: Zone, w: Write) -> dict[str, Any]:
    not_ahead(body.day, today)
    return activities.add_activity(w, body.model_dump(mode="json"), zone)


@router.patch("/activities/{activity_id}")
def edit_activity(
    activity_id: str, body: ActivityEdit, today: Today, zone: Zone, w: Write
) -> dict[str, Any]:
    not_ahead(body.day, today)
    change = body.model_dump(mode="json", exclude_unset=True)
    return activities.edit_activity(w, activity_id, change, zone)


@router.delete("/activities/{activity_id}")
def delete_activity(activity_id: str, zone: Zone, w: Write) -> dict[str, Any]:
    activities.delete_activity(w, activity_id, zone)
    return {}
