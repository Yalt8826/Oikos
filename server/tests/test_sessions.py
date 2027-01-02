import sqlite3

import pytest
from fastapi.testclient import TestClient
from helpers import WEDNESDAY, add_task, set_clock, state

from oikos.db import rows, write


def start(http: TestClient, session_id: str = "session-1", at: str = "11:10", **more):
    """Times are UTC; 11:10 is 16:40 in India."""
    body = {
        "id": session_id,
        "task_id": "task-read",
        "day": WEDNESDAY,
        "started_at": f"{WEDNESDAY}T{at}:00Z",
    }
    return http.post("/api/sessions", json=body | more)


def stop(http: TestClient, session_id: str = "session-1", at: str = "11:55", **more):
    body = {"ended_at": f"{WEDNESDAY}T{at}:00Z"}
    return http.patch(f"/api/sessions/{session_id}", json=body | more)


def times(http: TestClient) -> dict[str, tuple[str, str | None]]:
    def short(at: str | None) -> str | None:
        return at and at[11:16]

    return {
        s["id"]: (short(s["started_at"]), short(s["ended_at"])) for s in state(http)["sessions"]
    }


@pytest.fixture(autouse=True)
def a_task(http: TestClient, signed_in: None) -> None:
    add_task(http)


def test_a_timer_starts_runs_and_stops_with_its_note(http: TestClient) -> None:
    assert start(http).is_success
    assert start(http).is_success  # sent again after a lost answer
    assert times(http) == {"session-1": ("11:10", None)}
    assert stop(http, note="  Chapter 5, half of it \n").is_success
    [session] = state(http)["sessions"]
    assert session == {
        "id": "session-1",
        "task_id": "task-read",
        "subtask_id": None,
        "first_id": None,
        "kind": None,
        "day": WEDNESDAY,
        "started_at": f"{WEDNESDAY}T11:10:00Z",
        "ended_at": f"{WEDNESDAY}T11:55:00Z",
        "note": "Chapter 5, half of it",
        "actor": "human",
    }


def test_times_from_any_zone_are_kept_in_utc(http: TestClient) -> None:
    start(http, started_at=f"{WEDNESDAY}T16:40:00.512+05:30")
    assert times(http) == {"session-1": ("11:10", None)}
    assert start(http, "session-2", started_at=f"{WEDNESDAY}T16:40:00").status_code == 422


def test_only_one_timer_runs(http: TestClient) -> None:
    add_task(http, "task-math", subject="dMAT")
    start(http)
    start(http, "session-2", "11:30", task_id="task-math")
    assert times(http) == {"session-1": ("11:10", "11:30"), "session-2": ("11:30", None)}


def test_a_timer_that_arrives_late_does_not_cut_the_newer_one(http: TestClient) -> None:
    start(http, "session-2", "11:30")
    start(http, "session-1", "11:10")
    assert times(http) == {"session-1": ("11:10", "11:30"), "session-2": ("11:30", None)}


def test_a_start_sent_twice_does_not_stop_a_later_timer(http: TestClient) -> None:
    start(http)
    start(http, "session-2", "11:30")
    start(http)
    assert times(http)["session-2"] == ("11:30", None)


def test_every_session_of_a_repeating_task_is_kept(http: TestClient) -> None:
    for month in range(1, 13):
        day = f"2026-{month:02}-05"
        at = {"started_at": f"{day}T05:00:00Z", "ended_at": f"{day}T06:00:00Z"}
        assert start(http, f"session-{month}", day=day, note=f"Month {month}", **at).is_success
    assert [s["note"] for s in state(http)["sessions"]] == [f"Month {n}" for n in range(1, 13)]


def test_work_that_was_not_timed_leaves_the_timer_alone_and_can_be_moved(http: TestClient) -> None:
    start(http, "session-2", "11:30")
    past = {"ended_at": f"{WEDNESDAY}T10:00:00Z", "note": "Chapter 4"}
    assert start(http, at="09:00", **past).is_success
    assert times(http) == {"session-1": ("09:00", "10:00"), "session-2": ("11:30", None)}
    moved = {"day": "2026-12-22", "started_at": "2026-12-22T20:00:00Z"}  # 01:30 in India
    assert http.patch(
        "/api/sessions/session-1", json=moved | {"ended_at": "2026-12-22T20:40:00Z"}
    ).is_success
    session = next(s for s in state(http)["sessions"] if s["id"] == "session-1")
    assert (session["day"], session["note"]) == ("2026-12-22", "Chapter 4")
    assert times(http)["session-1"] == ("20:00", "20:40")
    late = http.patch("/api/sessions/session-1", json={"started_at": "2026-12-22T20:41:00Z"})
    assert late.json()["detail"] == "A session cannot end before it starts."
    ahead = http.patch("/api/sessions/session-1", json={"day": "2026-12-25"})
    assert ahead.status_code == 422


def test_a_session_that_makes_no_sense_is_refused(http: TestClient) -> None:
    start(http)
    refused = stop(http, at="11:09")
    assert refused.json()["detail"] == "A session cannot end before it starts."
    assert start(http, "session-2", day="2026-12-25").status_code == 422
    assert start(http, "session-3", task_id="no-such-task").status_code == 404
    assert stop(http, "session-9").json()["detail"] == "This session was deleted."
    assert times(http) == {"session-1": ("11:10", None)}


def test_deleting_a_task_stops_its_timer_and_undo_brings_both_back(
    http: TestClient, db: sqlite3.Connection
) -> None:
    start(http)
    http.delete("/api/tasks/task-read")
    assert state(http)["sessions"] == []
    assert rows(db, "select ended_at from session")[0]["ended_at"] is not None
    action = rows(db, "select action from change order by id desc limit 1")[0]["action"]
    with write(db, "human") as w:
        w.undo(action)
    assert times(http) == {"session-1": ("11:10", None)}


def test_a_deleted_session_is_gone(http: TestClient) -> None:
    start(http)
    assert http.delete("/api/sessions/session-1").is_success
    assert http.delete("/api/sessions/session-1").is_success
    assert state(http)["sessions"] == []


def test_sessions_leave_with_their_finished_task(http: TestClient) -> None:
    add_task(http, "task-once", repeat=None)
    start(http, task_id="task-once", ended_at=f"{WEDNESDAY}T11:20:00Z")
    http.put(f"/api/tasks/task-once/done/{WEDNESDAY}")
    assert len(state(http)["sessions"]) == 1
    set_clock(http, 2027, 1, 20, 12, 0)
    assert state(http)["sessions"] == []


def test_notes_on_a_task_are_written_changed_and_deleted(http: TestClient) -> None:
    note = {"id": "note-0001", "task_id": "task-read", "text": " Library copy \n due Friday "}
    written = {"written_at": f"{WEDNESDAY}T12:00:00Z"}
    for _ in range(2):
        assert http.post("/api/task-notes", json=note | written).is_success
    [saved] = state(http)["notes"]
    assert (saved["text"], saved["actor"]) == ("Library copy \n due Friday", "human")
    http.patch("/api/task-notes/note-0001", json={"text": "Due Monday"})
    assert state(http)["notes"][0]["text"] == "Due Monday"
    http.delete("/api/task-notes/note-0001")
    assert state(http)["notes"] == []
    late = http.patch("/api/task-notes/note-0001", json={"text": "Due Tuesday"})
    assert (late.status_code, late.json()["detail"]) == (404, "This note was deleted.")


def test_an_empty_note_is_refused(http: TestClient) -> None:
    note = {"id": "note-0001", "task_id": "task-read", "text": "  "}
    body = note | {"written_at": f"{WEDNESDAY}T12:00:00Z"}
    assert http.post("/api/task-notes", json=body).status_code == 422


def test_quotes_are_added_changed_and_deleted(http: TestClient) -> None:
    first = {"id": "quote-01", "text": "Know thyself", "author": "Delphi", "day": WEDNESDAY}
    second = {"id": "quote-02", "text": "Nothing in excess", "day": WEDNESDAY}
    assert http.post("/api/quotes", json=first).is_success
    assert http.post("/api/quotes", json=second).is_success
    http.patch("/api/quotes/quote-02", json={"author": "Solon"})
    assert state(http)["quotes"] == [
        first,
        second | {"author": "Solon"},
    ]
    http.delete("/api/quotes/quote-01")
    assert [q["id"] for q in state(http)["quotes"]] == ["quote-02"]
    assert http.patch("/api/quotes/quote-01", json={"text": "x"}).status_code == 404


@pytest.mark.parametrize("path", ["/api/sessions", "/api/task-notes", "/api/quotes"])
def test_all_of_it_needs_a_login(http: TestClient, path: str) -> None:
    http.cookies.clear()
    assert http.post(path, json={}).status_code == 401
