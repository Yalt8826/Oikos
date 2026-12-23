import json
import sqlite3

import pytest
from fastapi.testclient import TestClient
from helpers import WEDNESDAY, add_task, set_clock, state


@pytest.fixture(autouse=True)
def a_task(http: TestClient, signed_in: None) -> None:
    add_task(http, "task-sheet", None, subject="Problem set 3", due=WEDNESDAY)


def add(http: TestClient, subtask_id: str = "subtask-q1", name: str = "Question 1", **more):
    body = {"id": subtask_id, "task_id": "task-sheet", "name": name}
    return http.post("/api/subtasks", json=body | more)


def edit(http: TestClient, subtask_id: str = "subtask-q1", **values):
    return http.patch(f"/api/subtasks/{subtask_id}", json=values)


def start(http: TestClient, session_id: str = "session-1", **more):
    body = {"id": session_id, "task_id": "task-sheet", "day": WEDNESDAY}
    return http.post("/api/sessions", json=body | {"started_at": f"{WEDNESDAY}T11:10:00Z"} | more)


def note(http: TestClient, **more):
    body = {"id": "note-sign", "task_id": "task-sheet", "text": "Sign error"}
    written = {"written_at": f"{WEDNESDAY}T11:30:00Z"}
    return http.post("/api/task-notes", json=body | written | more)


def said(http: TestClient, count: int = 1) -> list[str]:
    return [change["what"] for change in http.get("/api/changes").json()[:count]]


def test_steps_keep_their_order_and_their_ticks(http: TestClient) -> None:
    for n in (3, 1, 2):
        add(http, f"subtask-q{n}", f"Question {n}")
    add(http, "subtask-q3", "Question 3")  # the first answer was lost
    assert said(http) == ["Added the subtask “Question 2” of “Problem set 3”"]
    edit(http, done_on=WEDNESDAY)
    assert said(http) == ["Ticked the subtask “Question 1” of “Problem set 3”"]
    assert [(s["name"], s["done_on"]) for s in state(http)["subtasks"]] == [
        ("Question 3", None),
        ("Question 1", WEDNESDAY),
        ("Question 2", None),
    ]
    edit(http, name="Question 1b")
    assert state(http)["subtasks"][1]["done_on"] == WEDNESDAY
    edit(http, done_on=None)
    assert said(http, 2) == [
        "Unticked the subtask “Question 1b” of “Problem set 3”",
        "Renamed the subtask “Question 1” to “Question 1b”",
    ]


def test_sessions_and_notes_belong_to_a_step(http: TestClient) -> None:
    add(http)
    start(http, subtask_id="subtask-q1")
    note(http)
    http.patch("/api/task-notes/note-sign", json={"subtask_id": "subtask-q1"})
    assert said(http) == ["Marked a note on “Problem set 3” as for the subtask “Question 1”"]
    assert state(http)["notes"][0]["text"] == "Sign error"
    day = http.get("/api/summary").json()
    assert [day["sessions"][0]["subtask"], day["notes"][0]["subtask"]] == ["Question 1"] * 2
    assert day["tasks"][0]["subtasks"] == [{"id": "subtask-q1", "name": "Question 1", "done": 0}]
    http.patch("/api/sessions/session-1", json={"subtask_id": None})
    assert said(http) == ["Marked a session on “Problem set 3” as for the whole task"]
    assert state(http)["sessions"][0]["subtask_id"] is None


def test_a_deleted_step_leaves_its_work_with_the_task(http: TestClient) -> None:
    add(http)
    start(http, subtask_id="subtask-q1")
    http.delete("/api/subtasks/subtask-q1")
    deleted = http.get("/api/changes").json()[0]["id"]
    assert [state(http)[kind] == [] for kind in ("subtasks", "sessions")] == [True, False]
    assert http.get("/api/summary").json()["sessions"][0]["subtask"] is None
    # One that was started offline, before the phone knew.
    late = start(http, "session-2", subtask_id="subtask-q1", started_at=f"{WEDNESDAY}T12:00:00Z")
    assert late.is_success
    http.post(f"/api/changes/{deleted}/undo")
    assert http.get("/api/summary").json()["sessions"][0]["subtask"] == "Question 1"


def test_what_is_refused(http: TestClient) -> None:
    add_task(http)
    add(http, "subtask-other", "Of another task", task_id="task-read")
    assert start(http, subtask_id="subtask-other").status_code == 422
    assert note(http, subtask_id="subtask-nothing").status_code == 404
    assert add(http, "subtask-late", task_id="task-nothing").status_code == 404
    assert add(http, "subtask-empty", "  ").status_code == 422
    add(http)
    assert edit(http, done_on="2026-12-25").status_code == 422
    http.delete("/api/subtasks/subtask-q1")
    assert edit(http, done_on=WEDNESDAY).status_code == 404


def test_steps_come_and_go_with_their_task(http: TestClient) -> None:
    add(http)
    http.delete("/api/tasks/task-sheet")
    assert state(http)["subtasks"] == []
    deleted = http.get("/api/changes").json()[0]["id"]
    http.post(f"/api/changes/{deleted}/undo")
    assert len(state(http)["subtasks"]) == 1
    http.put(f"/api/tasks/task-sheet/done/{WEDNESDAY}")
    set_clock(http, 2027, 1, 20, 12, 0)
    assert state(http)["subtasks"] == []  # the task was finished long ago


def test_changes_from_before_there_were_subtasks_can_still_be_undone(
    http: TestClient, db: sqlite3.Connection
) -> None:
    start(http)
    for text in ("Half", "All of it"):
        http.patch("/api/sessions/session-1", json={"note": text})
    for change in db.execute("select id, before from change where before is not null").fetchall():
        before = json.loads(change["before"])
        before.pop("subtask_id", None)
        db.execute("update change set before = ? where id = ?", (json.dumps(before), change["id"]))
    second, first = http.get("/api/changes").json()[:2]
    assert second["what"] == "Changed a session on “Problem set 3”"
    for change, left in ((second, "Half"), (first, "")):
        assert http.post(f"/api/changes/{change['id']}/undo").is_success
        assert state(http)["sessions"][0]["note"] == left
