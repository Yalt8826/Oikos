"""/api/summary and /api/changes."""

import asyncio
from datetime import date
from typing import Annotated, Any

from fastapi import APIRouter, Query, Request

from . import history
from .api_street import Today, Write
from .request import Actor, Db, Now
from .summary import summary

router = APIRouter()
# A question stays open this long at most. Stopping the server waits for the open ones.
LOOKS = 20
LOOK_EVERY = 0.5  # seconds


@router.get("/summary")
def one_day(
    request: Request, db: Db, actor: Actor, today: Today, now: Now, day: date | None = None
) -> dict[str, Any]:
    return summary(db, day or today, now, request.app.state.settings.zone)


@router.get("/changes")
def changes(
    request: Request,
    db: Db,
    actor: Actor,
    now: Now,
    most: Annotated[int, Query(ge=1, le=200)] = 20,
) -> list[dict[str, Any]]:
    return history.changes(db, now, request.app.state.settings.zone, most=most)


@router.get("/changes/last")
async def last_change(db: Db, actor: Actor, after: int | None = None) -> dict[str, int]:
    """The number of the newest change. Asked with the one already known, it waits a while for a
    newer one, so an app that is open hears of it at once."""
    last = history.last_change(db)
    for _ in range(LOOKS):
        if last != after:
            break
        await asyncio.sleep(LOOK_EVERY)
        last = history.last_change(db)
    return {"last": last}


@router.post("/changes/{change_id}/undo")
def undo(change_id: str, w: Write) -> dict[str, str]:
    """Answers with the id of the undo itself, which can be undone too."""
    history.undo(w, change_id)
    return {"id": w.action}
