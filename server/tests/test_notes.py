import pytest
from fastapi.testclient import TestClient
from helpers import state


@pytest.fixture(autouse=True)
def someone(signed_in: None) -> None:
    pass


def add(http: TestClient, note_id: str, text: str, at: str = "2026-12-23T12:00:00Z"):
    return http.post("/api/notes", json={"id": note_id, "text": text, "written_at": at})


def test_a_note_is_written_once_changed_and_deleted(http: TestClient) -> None:
    for _ in range(2):  # the answer to the first one was lost
        assert add(http, "note-hostel", " Ask about the room \n").status_code == 200
    add(http, "note-older", "Written offline this morning", "2026-12-23T04:00:00Z")
    assert [n["text"] for n in state(http)["notebook"]] == [
        "Written offline this morning",
        "Ask about the room",
    ]
    http.patch("/api/notes/note-hostel", json={"text": "Ask about both rooms"})
    assert state(http)["notebook"][-1]["text"] == "Ask about both rooms"
    http.delete("/api/notes/note-hostel")
    assert len(state(http)["notebook"]) == 1
    assert http.patch("/api/notes/note-hostel", json={"text": "Late"}).status_code == 404


def test_what_a_note_can_be(http: TestClient) -> None:
    assert add(http, "note-empty", "  ").status_code == 422
    assert add(http, "note-long", "x" * 10_001).status_code == 422
    assert add(http, "note-fine", "x" * 10_000).status_code == 200


def test_a_note_in_the_history_and_in_the_day(http: TestClient) -> None:
    add(http, "note-hostel", "Ask about the room\nbefore Friday")
    [change] = http.get("/api/changes").json()
    assert change["what"] == "Wrote the note “Ask about the room before Friday”"
    assert [n["text"] for n in http.get("/api/summary").json()["notebook"]] == [
        "Ask about the room\nbefore Friday"
    ]
    assert http.get("/api/summary?day=2026-12-22").json()["notebook"] == []
    http.post(f"/api/changes/{change['id']}/undo")
    assert state(http)["notebook"] == []
