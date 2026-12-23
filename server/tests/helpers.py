"""What the tests of the data share: a clock that is set by hand, and short ways to ask."""

from datetime import UTC, datetime
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from oikos.request import get_now

INDIA = ZoneInfo("Asia/Kolkata")
WEDNESDAY = "2026-12-23"


def set_clock(http: TestClient, *local: int) -> None:
    now = datetime(*local, tzinfo=INDIA).astimezone(UTC)
    http.app.dependency_overrides[get_now] = lambda: now


def add_task(http: TestClient, task_id: str = "task-read", repeat: str | None = "0123456", **more):
    body = {"id": task_id, "subject": "Read 30 pages", "due": "2026-12-01", "repeat_days": repeat}
    return http.post("/api/tasks", json=body | more)


def state(http: TestClient) -> dict:
    return http.get("/api/state").json()
