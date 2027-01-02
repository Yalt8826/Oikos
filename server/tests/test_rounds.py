"""The rounds of a pomodoro are one session: docs/adr/016-one-session-of-rounds.md"""

import pytest
from fastapi.testclient import TestClient
from helpers import WEDNESDAY, add_task, state
from test_sessions import start, stop, times

HOURS = {
    "round-one": ("11:10", "11:35"),
    "round-two": ("11:40", "12:05"),
    "round-thr": ("12:10", ""),
}


@pytest.fixture(autouse=True)
def three_rounds(http: TestClient, signed_in: None) -> None:
    """Two that are over and one that runs, with breaks of five minutes."""
    add_task(http)
    add_task(http, "task-math", subject="dMAT")
    step = {"id": "subtask-five", "task_id": "task-read", "name": "Chapter 5"}
    http.post("/api/subtasks", json=step)
    for row_id, (began, ended) in HOURS.items():
        first = None if row_id == "round-one" else "round-one"
        assert start(http, row_id, began, first_id=first).is_success
        if ended:
            assert stop(http, row_id, ended).is_success


def sessions(http: TestClient) -> dict[str, dict]:
    return {row["id"]: row for row in state(http)["sessions"]}


def study_note(http: TestClient, session_id: str, **more):
    body = {"id": "note-0001", "task_id": "task-read", "session_id": session_id, "text": "2.1"}
    return http.post("/api/task-notes", json=body | {"written_at": f"{WEDNESDAY}T12:20:00Z"} | more)


def said(http: TestClient) -> str:
    return http.get("/api/changes").json()[0]["what"]


def undo(http: TestClient) -> None:
    last = http.get("/api/changes").json()[0]["id"]
    assert http.post(f"/api/changes/{last}/undo").is_success


def test_each_round_keeps_its_times_and_says_where_it_belongs(http: TestClient) -> None:
    assert times(http) == {k: (a, b or None) for k, (a, b) in HOURS.items()}
    found = {row["first_id"] for row in sessions(http).values()}
    assert found == {None, "round-one"}
    # A link to a later round leads to the first as well, and sending one twice saves it once.
    for _ in range(2):
        start(http, "round-four", "12:40", first_id="round-two")
    assert sessions(http)["round-four"]["first_id"] == "round-one"


def test_a_pomodoro_says_so_from_its_first_round_on(http: TestClient) -> None:
    assert sessions(http)["round-two"]["kind"] == "pomodoro"  # also from an app that doesn't say it
    stop(http, "round-thr", "12:20")
    assert start(http, "only-one", "13:00", kind="pomodoro").is_success
    stop(http, "only-one", "13:20")
    start(http, "normal-one", "14:00")
    kinds = {row["id"]: row["kind"] for row in sessions(http).values()}
    assert (kinds["only-one"], kinds["normal-one"]) == ("pomodoro", None)
    assert start(http, "what-else", "15:00", kind="nap").status_code == 422


def test_a_day_has_it_once_with_the_breaks_left_out(http: TestClient) -> None:
    stop(http, "round-thr", "12:20", note="Chapter 5")
    [session] = http.get("/api/summary").json()["sessions"]
    assert session == {
        "id": "round-one",
        "task_id": "task-read",
        "subject": "Read 30 pages",
        "subtask": None,
        "started_at": f"{WEDNESDAY}T11:10:00Z",
        "ended_at": f"{WEDNESDAY}T12:20:00Z",
        "note": "Chapter 5",
        "minutes": 60,
        "rounds": 3,
        "actor": "human",
    }


def test_it_runs_as_long_as_one_of_its_rounds_does(http: TestClient) -> None:
    assert http.get("/api/summary").json()["sessions"][0]["ended_at"] is None


def test_the_note_is_one_for_all_whichever_round_it_was_sent_for(http: TestClient) -> None:
    stop(http, "round-thr", "12:20", note="From the last round")
    assert said(http) == "Ended the session on “Read 30 pages”"
    notes = {row["id"]: row["note"] for row in sessions(http).values()}
    assert notes == {"round-one": "From the last round", "round-two": "", "round-thr": ""}
    undo(http)
    assert sessions(http)["round-one"]["note"] == ""
    assert sessions(http)["round-thr"]["ended_at"] is None


def test_the_subtask_is_one_for_all_and_its_notes_come_along(http: TestClient) -> None:
    study_note(http, "round-two")
    http.patch("/api/sessions/round-two", json={"subtask_id": "subtask-five"})
    assert said(http) == "Marked a session on “Read 30 pages” as for the subtask “Chapter 5”"
    assert {row["subtask_id"] for row in sessions(http).values()} == {"subtask-five"}
    assert state(http)["notes"][0]["subtask_id"] == "subtask-five"
    start(http, "round-four", "12:40", first_id="round-one")  # it did not know yet
    assert sessions(http)["round-four"]["subtask_id"] == "subtask-five"


def test_deleted_it_is_gone_with_all_rounds_and_undone_it_is_back(http: TestClient) -> None:
    study_note(http, "round-one")
    http.delete("/api/sessions/round-one")
    assert said(http) == "Deleted a session on “Read 30 pages”"
    assert sessions(http) == {}
    assert [note["text"] for note in state(http)["notes"]] == ["2.1"]  # stays with the task
    undo(http)
    assert times(http) == {k: (a, b or None) for k, (a, b) in HOURS.items()}


def test_one_round_can_go_alone(http: TestClient) -> None:
    http.delete("/api/sessions/round-two")
    assert list(sessions(http)) == ["round-one", "round-thr"]


def test_a_round_that_comes_after_its_session_was_deleted_is_kept(http: TestClient) -> None:
    http.delete("/api/sessions/round-one")
    assert start(http, "round-four", "12:40", first_id="round-one").is_success
    http.patch("/api/sessions/round-four", json={"note": "Work is worth keeping"})
    assert [row["note"] for row in sessions(http).values()] == ["Work is worth keeping"]
    [session] = http.get("/api/summary").json()["sessions"]
    assert (session["id"], session["note"]) == ("round-one", "Work is worth keeping")


def test_a_note_belongs_to_a_session(http: TestClient) -> None:
    http.patch("/api/sessions/round-one", json={"subtask_id": "subtask-five"})
    assert study_note(http, "round-thr").is_success
    [note] = state(http)["notes"]
    assert (note["session_id"], note["subtask_id"]) == ("round-one", "subtask-five")
    assert http.get("/api/summary").json()["notes"][0]["session_id"] == "round-one"


def test_what_is_refused(http: TestClient) -> None:
    other = {"task_id": "task-math"}
    assert start(http, "round-four", first_id="no-such-session").status_code == 404
    elsewhere = start(http, "round-four", first_id="round-one", **other)
    assert elsewhere.json()["detail"] == "That session is on another task."
    assert study_note(http, "round-one", **other).json()["detail"] == (
        "That session is on another task."
    )
    assert study_note(http, "no-such-session").status_code == 404
    assert start(http, "round-four", first_id="round-one", note="Lost").status_code == 422
    assert len(sessions(http)) == 3


def test_an_app_that_does_not_know_this_yet_saves_as_before(http: TestClient) -> None:
    stop(http, "round-thr", "12:20")
    start(http, "old-phone", "13:00", ended_at=f"{WEDNESDAY}T13:25:00Z", note="A round")
    day = http.get("/api/summary").json()["sessions"]
    assert [(row["id"], row["rounds"], row["note"]) for row in day] == [
        ("round-one", 3, ""),
        ("old-phone", 1, "A round"),
    ]
