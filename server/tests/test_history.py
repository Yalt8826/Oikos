"""The day summary, the list of changes, and undo, asked for as an agent would and as the phone."""

import sqlite3
import time
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from helpers import WEDNESDAY, add_task, set_clock, state
from test_agent_keys import NOW, as_agent
from test_sessions import start, stop

from oikos import agent_keys, api_history


@pytest.fixture(autouse=True)
def someone(signed_in: None) -> None:
    pass


@pytest.fixture
def noesis(db: sqlite3.Connection) -> dict:
    return as_agent(agent_keys.add_key(db, "noesis", NOW))


def one_time(http: TestClient, task_id: str, subject: str, due: str, **who):
    body = {"id": task_id, "subject": subject, "due": due}
    return http.post("/api/tasks", json=body, **who)


def words(http: TestClient) -> list[str]:
    return [change["what"] for change in http.get("/api/changes").json()]


def undo_last(http: TestClient, **who):
    return http.post(f"/api/changes/{http.get('/api/changes').json()[0]['id']}/undo", **who)


def test_a_day_in_full(http: TestClient) -> None:
    add_task(http)
    one_time(http, "task-late", "Send the form", "2026-12-20")
    one_time(http, "task-then", "Buy eggs", "2026-12-24")
    habit = {"id": "habit-read", "name": "Reading", "per_week": 5, "task_id": "task-read"}
    http.post("/api/habits", json=habit)
    http.put("/api/tasks/task-read/done/2026-12-21")
    http.put(f"/api/tasks/task-read/done/{WEDNESDAY}")
    start(http)
    stop(http, note="Chapter 5")
    note = {
        "id": "note-one",
        "task_id": "task-read",
        "text": "Skip 40",
        "written_at": "2026-12-23T22:00:00Z",
    }
    http.post("/api/task-notes", json=note)  # 03:30 the next morning, still the same day

    day = http.get("/api/summary").json()
    assert day["day"] == WEDNESDAY
    assert [(t["subject"], t["done"], t["carried_over"]) for t in day["tasks"]] == [
        ("Read 30 pages", True, False),
        ("Send the form", False, True),
    ]
    assert [(h["name"], h["done"], h["this_week"]) for h in day["habits"]] == [("Reading", True, 2)]
    assert [(s["subject"], s["minutes"], s["note"]) for s in day["sessions"]] == [
        ("Read 30 pages", 45, "Chapter 5")
    ]
    assert [n["text"] for n in day["notes"]] == ["Skip 40"]

    tomorrow = http.get("/api/summary?day=2026-12-24").json()
    assert [t["subject"] for t in tomorrow["tasks"]] == ["Read 30 pages", "Buy eggs"]
    assert http.get("/api/summary?day=soon").status_code == 422


def test_changes_are_told_in_words(http: TestClient) -> None:
    one_time(http, "task-eggs", "Buy eggs", "2026-12-24")
    http.patch("/api/tasks/task-eggs", json={"subject": "Buy 12 eggs"})
    http.patch("/api/tasks/task-eggs", json={"due": "2026-12-25"})
    http.patch("/api/tasks/task-eggs", json={"repeat_days": "6"})
    http.post("/api/habits", json={"id": "habit-gym", "name": "Gym", "per_week": 4})
    http.put(f"/api/habits/habit-gym/ticks/{WEDNESDAY}")
    http.delete(f"/api/habits/habit-gym/ticks/{WEDNESDAY}")
    http.put("/api/habits/habit-gym/ticks/2026-12-22")
    add_task(http)
    start(http)
    start(http, "session-2", "11:30")
    stop(http, "session-2")
    http.delete("/api/tasks/task-eggs")
    assert words(http)[::-1] == [
        "Added the task “Buy eggs”, for 24 December",
        "Renamed the task “Buy eggs” to “Buy 12 eggs”",
        "Moved the task “Buy 12 eggs” to 25 December",
        "Made the task “Buy 12 eggs” repeat every Sunday",
        "Added the habit “Gym”",
        "Ticked “Gym”",
        "Unticked “Gym”",
        "Ticked “Gym” for 22 December",
        "Added the task “Read 30 pages”, every day",
        "Started a session on “Read 30 pages”",
        "Started a session on “Read 30 pages”",
        "Ended the session on “Read 30 pages”",
        "Deleted the task “Buy 12 eggs”",
    ]


def test_an_agents_change_is_shown_and_taken_back(http: TestClient, noesis: dict) -> None:
    one_time(http, "task-mine", "Mine", WEDNESDAY)
    one_time(http, "task-eggs", "Buy eggs", "2026-12-24", **noesis)
    [change] = state(http)["changes"]  # the phone is only told what agents did
    assert (change["actor"], change["undone_by"]) == ("agent:noesis", None)
    assert http.post(f"/api/changes/{change['id']}/undo").status_code == 200
    after = state(http)
    assert [task["subject"] for task in after["tasks"]] == ["Mine"]
    assert [c["undone_by"] for c in after["changes"]] == ["human"]
    again = http.post(f"/api/changes/{change['id']}/undo")
    assert (again.status_code, again.json()["detail"]) == (409, "That was already undone.")


def test_changes_to_one_thing_are_undone_one_after_the_other(http: TestClient) -> None:
    one_time(http, "task-eggs", "Buy eggs", WEDNESDAY)
    for name in ("Buy 6 eggs", "Buy 12 eggs"):
        http.patch("/api/tasks/task-eggs", json={"subject": name})
    twelve, six, _ = (change["id"] for change in http.get("/api/changes").json())
    assert http.post(f"/api/changes/{six}/undo").status_code == 409  # the later one goes first
    assert http.post(f"/api/changes/{twelve}/undo").status_code == 200
    assert http.post(f"/api/changes/{six}/undo").status_code == 200
    assert state(http)["tasks"][0]["subject"] == "Buy eggs"


def test_a_habit_still_works_after_its_task_was_undone(http: TestClient, noesis: dict) -> None:
    add_task(http)
    http.post("/api/habits", json={"id": "habit-read", "name": "Reading", "per_week": 5})
    http.patch("/api/habits/habit-read", json={"task_id": "task-read"})
    added = http.get("/api/changes").json()[-1]
    start(http)
    assert http.post(f"/api/changes/{added['id']}/undo").status_code == 200
    assert http.put(f"/api/habits/habit-read/ticks/{WEDNESDAY}").status_code == 200
    now = state(http)
    assert (now["tasks"], now["habits"][0]["task_id"]) == ([], None)
    assert now["habits"][0]["days"] == [WEDNESDAY]


def test_undoing_a_new_timer_lets_the_old_one_run_on(http: TestClient) -> None:
    add_task(http)
    start(http)
    start(http, "session-2", "11:30")
    assert undo_last(http).status_code == 200
    assert [(s["id"], s["ended_at"]) for s in state(http)["sessions"]] == [("session-1", None)]


def test_undo_never_leaves_two_timers_running(http: TestClient) -> None:
    add_task(http)
    start(http)
    stop(http)
    stopped = http.get("/api/changes").json()[0]["id"]
    start(http, "session-2", "12:00")
    refused = http.post(f"/api/changes/{stopped}/undo")
    assert (refused.status_code, "Another timer" in refused.json()["detail"]) == (409, True)
    assert [s["ended_at"] is None for s in state(http)["sessions"]] == [False, True]


def test_an_undo_can_be_undone(http: TestClient) -> None:
    one_time(http, "task-eggs", "Buy eggs", WEDNESDAY)
    undone = undo_last(http).json()["id"]
    assert state(http)["tasks"] == []
    assert http.post(f"/api/changes/{undone}/undo").status_code == 200
    assert len(state(http)["tasks"]) == 1
    [added] = http.get("/api/changes").json()
    assert added["undone_by"] is None
    assert undo_last(http).status_code == 200  # and the first change can be taken back once more
    assert state(http)["tasks"] == []
    assert http.get("/api/changes").json()[0]["undone_by"] == "human"


def test_only_the_last_two_weeks_are_listed(http: TestClient) -> None:
    one_time(http, "task-eggs", "Buy eggs", WEDNESDAY)
    set_clock(http, 2027, 1, 7, 12)
    assert words(http) == []
    assert http.get("/api/changes?most=0").status_code == 422


def test_an_open_app_hears_of_a_change_at_once(
    http: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(api_history, "LOOK_EVERY", 0.02)
    first = http.get("/api/changes/last").json()["last"]
    # Nothing new: it waits, then says so.
    assert http.get(f"/api/changes/last?after={first}").json() == {"last": first}
    with ThreadPoolExecutor() as other:
        monkeypatch.setattr(api_history, "LOOKS", 500)
        waiting = other.submit(http.get, f"/api/changes/last?after={first}")
        time.sleep(0.1)
        assert not waiting.done()
        add_task(http)
        assert waiting.result(timeout=3).json()["last"] > first


def test_only_someone_signed_in_hears_of_changes(http: TestClient) -> None:
    http.cookies.clear()
    assert http.get("/api/changes/last").status_code == 401
