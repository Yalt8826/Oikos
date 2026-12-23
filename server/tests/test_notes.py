import base64

import pytest
from fastapi.testclient import TestClient
from helpers import state
from test_meals import JPEG

from oikos.config import Settings


@pytest.fixture(autouse=True)
def someone(signed_in: None) -> None:
    pass


def add(http: TestClient, note_id: str, text: str, at: str = "2026-12-23T12:00:00Z", **more):
    return http.post("/api/notes", json={"id": note_id, "text": text, "written_at": at} | more)


def tags(http: TestClient) -> list[list[str]]:
    return [note["tags"] for note in state(http)["notebook"]]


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


def test_tags_are_kept_once_and_spelled_as_before(http: TestClient) -> None:
    add(http, "note-first", "Heaps", tags=[" DSA ", "dsa", "to read"])
    add(http, "note-second", "Graphs", tags=["dsa"])
    add(http, "note-third", "No tag")
    assert tags(http) == [["DSA", "to read"], ["DSA"], []]
    # Tags and words change apart: an older app sends only the words.
    http.patch("/api/notes/note-first", json={"text": "Heaps and heapsort"})
    http.patch("/api/notes/note-second", json={"tags": []})
    http.patch("/api/notes/note-third", json={"tags": ["idea"]})
    assert tags(http) == [["DSA", "to read"], [], ["idea"]]
    assert [change["what"] for change in http.get("/api/changes").json()[:3]] == [
        "Tagged the note “No tag”: idea",
        "Untagged the note “Graphs”",
        "Changed the note “Heaps and heapsort”",
    ]
    untagged = http.get("/api/changes").json()[1]["id"]
    assert http.post(f"/api/changes/{untagged}/undo").status_code == 200
    assert tags(http)[1] == ["DSA"]


@pytest.mark.parametrize("tag", ["", "  ", "a,b", "#dsa", "two\nlines", "x" * 31])
def test_what_a_tag_can_not_be(http: TestClient, tag: str) -> None:
    assert add(http, "note-tagged", "Words", tags=[tag]).status_code == 422


def test_a_note_keeps_its_photo_apart_from_the_meals(http: TestClient, settings: Settings) -> None:
    photo = base64.b64encode(JPEG).decode()
    for _ in range(2):
        assert add(http, "note-board", "The board", photo=photo).status_code == 200
    add(http, "note-plain", "Only words")
    assert [note["photo"] for note in state(http)["notebook"]] == [True, False]
    shown = http.get("/api/notes/note-board/photo")
    assert (shown.content, shown.headers["content-type"]) == (JPEG, "image/jpeg")
    assert [str(f.relative_to(settings.photo_dir)) for f in settings.photo_dir.rglob("*.jpg")] == [
        "notes/note-board.jpg"
    ]
    assert http.get("/api/notes/note-plain/photo").status_code == 404
    http.delete("/api/notes/note-board")
    assert http.get("/api/notes/note-board/photo").status_code == 404
    http.cookies.clear()
    assert http.get("/api/notes/note-board/photo").status_code == 401


def test_a_photo_can_be_added_later_but_not_replaced(http: TestClient) -> None:
    add(http, "note-board", "The board", tags=["DSA"])
    photo, other = (base64.b64encode(JPEG + more).decode() for more in (b"", b"!"))
    change = {"text": "The board, wiped", "photo": photo}
    for _ in range(2):  # the second time after a lost answer
        assert http.patch("/api/notes/note-board", json=change).status_code == 200
    assert http.patch("/api/notes/note-board", json={"photo": other}).status_code == 422
    assert http.get("/api/notes/note-board/photo").content == JPEG
    assert state(http)["notebook"][0]["tags"] == ["DSA"]
    [added, *_] = http.get("/api/changes").json()
    assert added["what"] == "Added a photo to the note “The board, wiped”"
    http.post(f"/api/changes/{added['id']}/undo")
    assert http.get("/api/notes/note-board/photo").status_code == 404
    assert http.patch("/api/notes/note-board", json={"photo": other}).status_code == 200


def test_a_change_from_before_there_were_tags_can_be_undone(http: TestClient, db) -> None:
    add(http, "note-old", "Was")
    http.patch("/api/notes/note-old", json={"text": "Is"})
    db.execute("update change set before = json_remove(before, '$.tags', '$.photo')")
    http.post(f"/api/changes/{http.get('/api/changes').json()[0]['id']}/undo")
    assert state(http)["notebook"][0]["text"] == "Was"
