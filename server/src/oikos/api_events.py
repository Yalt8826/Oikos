"""/api/events, and what the calendar shows of days long past."""

from datetime import date, timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException
from pydantic import Field, StringConstraints

from . import events
from .api_street import Body, Clock, Id, Subject, Weekdays, Write
from .request import Actor, Db
from .summary import worked_on

router = APIRouter()

Place = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
Label = Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)]
Repeat = Weekdays | Literal["month", "year"]
Remind = Annotated[int, Field(ge=0, le=28 * 24 * 60)]  # minutes before it starts
Born = Annotated[int, Field(ge=1800, le=2200)]
Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=5000)]
MOST_DAYS = timedelta(days=42)  # six weeks, as many as a month can touch


class NewEvent(Body):
    id: Id
    kind: Literal["event", "birthday", "reminder"] = "event"
    title: Subject
    day: date
    last_day: date | None = None
    starts_at: Clock | None = None
    ends_at: Clock | None = None
    repeat_days: Repeat | None = None
    until: date | None = None
    place: Place = ""
    label: Label = ""
    remind: Remind | None = None
    born: Born | None = None
    notes: Notes = ""


class EventEdit(Body):
    """What is left out stays as it is. The kind always does."""

    title: Subject = ""
    day: date = date.min
    last_day: date = date.min
    starts_at: Clock | None = None
    ends_at: Clock | None = None
    repeat_days: Repeat | None = None
    until: date | None = None
    place: Place = ""
    label: Label = ""
    remind: Remind | None = None
    born: Born | None = None
    notes: Notes = ""


class DaysEdit(Body):
    """Of a series: one day or, with later, every one from it on. Nothing instead deletes them."""

    later: bool = False
    instead: NewEvent | None = None


@router.post("/events")
def add_event(body: NewEvent, w: Write) -> dict[str, Any]:
    return events.add_event(w, body.model_dump(mode="json"))


@router.patch("/events/{event_id}")
def edit_event(event_id: str, body: EventEdit, w: Write) -> dict[str, Any]:
    return events.edit_event(w, event_id, body.model_dump(mode="json", exclude_unset=True))


@router.delete("/events/{event_id}")
def delete_event(event_id: str, w: Write) -> dict[str, Any]:
    w.remove("event", event_id)
    return {}


@router.post("/events/{event_id}/days/{day}")
def change_days(event_id: str, day: date, body: DaysEdit, w: Write) -> dict[str, Any]:
    instead = body.instead.model_dump(mode="json") if body.instead else None
    return events.change_days(w, event_id, day, body.later, instead)


@router.get("/past")
def past(db: Db, actor: Actor, first: date, last: date) -> dict[str, Any]:
    """The state only has the ticks and sessions that still matter. These are all of them."""
    if not timedelta(0) <= last - first < MOST_DAYS:
        raise HTTPException(422, "Ask for six weeks at most.")
    return worked_on(db, first, last)
