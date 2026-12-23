"""Ending a day by hand after midnight. In these tests it is the night after Wednesday."""

import sqlite3

import pytest
from fastapi.testclient import TestClient
from helpers import WEDNESDAY, add_task, set_clock, state
from test_agent_keys import NOW, as_agent

from oikos import agent_keys

THURSDAY = "2026-12-24"

pytestmark = pytest.mark.usefixtures("signed_in")


def end(http: TestClient, day: str = WEDNESDAY, at: str = "2026-12-24T01:25:00+05:30", **who):
    return http.put(f"/api/days/{day}/end", json={"ended_at": at}, **who)


@pytest.fixture(autouse=True)
def night(http: TestClient, signed_in: None) -> None:
    set_clock(http, 2026, 12, 24, 1, 25)


def test_the_next_day_begins_at_once_and_ends_as_usual(http: TestClient) -> None:
    assert state(http)["day"] == WEDNESDAY
    assert end(http).is_success
    assert state(http)["day"] == THURSDAY
    assert state(http)["day_ends"] == [{"day": WEDNESDAY, "ended_at": "2026-12-23T19:55:00Z"}]
    for hour, day in ((3, THURSDAY), (4, THURSDAY), (23, THURSDAY)):
        set_clock(http, 2026, 12, 24, hour, 59)
        assert state(http)["day"] == day
    set_clock(http, 2026, 12, 25, 1, 0)
    assert state(http)["day"] == THURSDAY


def test_ended_twice_keeps_the_first_time(http: TestClient) -> None:
    end(http)
    assert end(http, at="2026-12-24T02:10:00+05:30").json()["ended_at"] == "2026-12-23T19:55:00Z"


@pytest.mark.parametrize(
    ("day", "at"),
    [
        (WEDNESDAY, "2026-12-23T23:50:00+05:30"),  # not midnight yet
        (WEDNESDAY, "2026-12-24T04:00:00+05:30"),  # over by itself
        (THURSDAY, "2026-12-24T01:25:00+05:30"),  # has not begun
        ("2026-12-21", "2026-12-24T01:25:00+05:30"),
    ],
)
def test_only_the_day_of_that_night_can_be_ended(http: TestClient, day: str, at: str) -> None:
    refused = end(http, day, at)
    assert (refused.status_code, state(http)["day_ends"]) == (422, [])


def test_there_is_no_way_back(http: TestClient) -> None:
    end(http)
    [change] = http.get("/api/changes").json()
    assert change["what"] == "Ended 23 December"
    refused = http.post(f"/api/changes/{change['id']}/undo")
    assert (refused.status_code, state(http)["day"]) == (409, THURSDAY)
    assert http.delete(f"/api/days/{WEDNESDAY}/end").status_code in (404, 405)


def test_an_agent_reads_when_it_was_but_cannot_do_it(
    http: TestClient, db: sqlite3.Connection
) -> None:
    noesis = as_agent(agent_keys.add_key(db, "noesis", NOW))
    assert end(http, **noesis).status_code == 422
    end(http)
    told = http.get(f"/api/summary?day={WEDNESDAY}", **noesis).json()
    assert (told["ended_at"], told["today"]) == ("2026-12-23T19:55:00Z", THURSDAY)


def test_a_note_belongs_to_the_day_it_was_written_in(http: TestClient) -> None:
    add_task(http)
    end(http)
    for name, minute in (("before", 20), ("after", 30)):
        note = {
            "id": f"note-{name}",
            "text": name,
            "written_at": f"2026-12-24T01:{minute}:00+05:30",
        }
        assert http.post("/api/notes", json=note).is_success
    for day, name in ((WEDNESDAY, "before"), (THURSDAY, "after")):
        notebook = http.get(f"/api/summary?day={day}").json()["notebook"]
        assert [page["text"] for page in notebook] == [name]
