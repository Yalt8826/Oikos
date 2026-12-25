import pytest
from fastapi.testclient import TestClient
from helpers import WEDNESDAY, add_task, state

LECTURE = {
    "title": "DSA lecture",
    "day": "2026-12-21",
    "starts_at": "10:00",
    "ends_at": "11:00",
    "repeat_days": "42",
    "until": "2027-01-29",
    "place": "Hall 2",
    "label": "College",
}


@pytest.fixture(autouse=True)
def someone(signed_in: None) -> None:
    pass


def add(http: TestClient, event_id: str = "event-dentist", **more):
    body = {"id": event_id, "title": "Dentist", "day": "2026-12-26"}
    return http.post("/api/events", json=body | more)


def edit(http: TestClient, event_id: str = "event-dentist", **change):
    return http.patch(f"/api/events/{event_id}", json=change)


def titles_on(http: TestClient, day: str) -> list[str]:
    return [event["title"] for event in http.get(f"/api/summary?day={day}").json()["events"]]


def told(http: TestClient) -> str:
    return http.get("/api/changes").json()[0]["what"]


def test_an_event_is_added_once_changed_and_deleted(http: TestClient) -> None:
    for _ in range(2):  # the answer to the first one was lost
        assert add(http, starts_at="11:00", ends_at="11:45").status_code == 200
    [event] = state(http)["events"]
    assert (event["title"], event["last_day"], event["place"]) == ("Dentist", "2026-12-26", "")
    edit(http, starts_at="12:00", ends_at="12:45", place="MG Road")
    assert state(http)["events"][0]["place"] == "MG Road"
    http.delete("/api/events/event-dentist")
    assert state(http)["events"] == []
    assert edit(http, title="Late").status_code == 404


def test_the_days_an_event_falls_on(http: TestClient) -> None:
    add(http, "event-lecture", **LECTURE)
    add(http, "event-trip", title="Hampi trip", day="2026-12-31", last_day="2027-01-02")
    add(http, "event-early", title="Run", day="2027-01-01", starts_at="06:00", ends_at="07:00")
    assert titles_on(http, "2026-12-18") == []  # a Friday before it began
    assert titles_on(http, "2026-12-21") == []  # a Monday
    assert titles_on(http, WEDNESDAY) == ["DSA lecture"]
    assert titles_on(http, "2027-01-01") == ["Hampi trip", "Run", "DSA lecture"]
    assert titles_on(http, "2027-01-02") == ["Hampi trip"]
    assert titles_on(http, "2027-01-29") == ["DSA lecture"]
    assert titles_on(http, "2027-02-03") == []


@pytest.mark.parametrize(
    "wrong",
    [
        {"title": " "},
        {"starts_at": "11:00"},
        {"starts_at": "24:00", "ends_at": "11:00"},
        {"starts_at": "11:00", "ends_at": "11:00"},
        {"last_day": "2026-12-25"},
        {"last_day": "2026-12-27", "starts_at": "11:00", "ends_at": "12:00"},
        {"last_day": "2026-12-27", "repeat_days": "5"},
        {"until": "2026-12-31"},
        {"repeat_days": "0", "until": "2026-12-27"},  # the first Monday is the 28th
        {"remind": -10},
        {"remind": 40321},  # more than four weeks
    ],
)
def test_what_an_event_cannot_be(http: TestClient, wrong: dict) -> None:
    assert add(http, **wrong).status_code == 422
    assert state(http)["events"] == []


def test_a_change_is_checked_with_all_the_rest(http: TestClient) -> None:
    add(http, "event-trip", title="Hampi trip", day="2026-12-31", last_day="2027-01-02")
    assert edit(http, "event-trip", starts_at="08:00", ends_at="09:00").status_code == 422
    assert edit(http, "event-trip", day="2027-01-07").status_code == 200
    [trip] = state(http)["events"]
    assert (trip["day"], trip["last_day"]) == ("2027-01-07", "2027-01-09")  # as long as before
    # Past midnight is fine: it ends the next morning.
    assert add(http, "event-train", starts_at="22:10", ends_at="06:30").status_code == 200


def test_a_label_is_spelled_as_before(http: TestClient) -> None:
    add(http, "event-lecture", **LECTURE)
    add(http, "event-exam", label=" college ")
    assert {event["label"] for event in state(http)["events"]} == {"College"}
    http.delete("/api/events/event-exam")
    edit(http, "event-lecture", label="COLLEGE")  # its own spelling can change
    assert state(http)["events"][0]["label"] == "COLLEGE"


def test_events_in_the_history(http: TestClient) -> None:
    add(http, "event-lecture", **LECTURE)
    assert told(http) == (
        "Added the event “DSA lecture”, on Wed, Fri until 29 January, 10:00 to 11:00"
    )
    add(http, "event-trip", title="Hampi trip", day="2026-12-31", last_day="2027-01-02")
    assert told(http) == "Added the event “Hampi trip”, 31 December to 2 January"
    add(http, starts_at="11:00", ends_at="11:45")
    edit(http, starts_at="12:00", ends_at="12:45")
    assert told(http) == "Moved the event “Dentist”: 26 December, 12:00 to 12:45"
    edit(http, title="Dentist, second visit")
    assert told(http) == "Renamed the event “Dentist” to “Dentist, second visit”"
    edit(http, place="MG Road")
    assert told(http) == "Changed the event “Dentist, second visit”"
    http.delete("/api/events/event-dentist")
    [change, *_] = http.get("/api/changes").json()
    assert change["what"] == "Deleted the event “Dentist, second visit”"
    http.post(f"/api/changes/{change['id']}/undo")
    assert "Dentist, second visit" in [event["title"] for event in state(http)["events"]]


def test_an_event_can_have_a_reminder(http: TestClient) -> None:
    add(http)
    assert state(http)["events"][0]["remind"] is None  # only when asked for
    add(http, "event-lecture", **LECTURE, remind=10)
    assert told(http) == (
        "Added the event “DSA lecture”, on Wed, Fri until 29 January, 10:00 to 11:00,"
        " with a reminder 10 min before"
    )
    said = []
    for minutes in (0, 90, 120, 1440, None):
        assert edit(http, "event-lecture", remind=minutes).json()["remind"] == minutes
        said.append(told(http))
    of = "the reminder for the event “DSA lecture”"
    assert said == [
        f"Set {of}: when it starts",
        f"Set {of}: 90 min before",
        f"Set {of}: 2 hours before",
        f"Set {of}: 1 day before",
        "Took the reminder off the event “DSA lecture”",
    ]


@pytest.mark.parametrize(
    ("minutes", "when"),
    [
        (0, "at 09:00 that day"),
        (30, "at 08:30 that day"),
        (720, "at 21:00 the day before"),
        (1440, "at 09:00 the day before"),
        (2880, "at 09:00 2 days before"),
    ],
)
def test_the_reminder_of_whole_days_counts_from_nine(
    http: TestClient, minutes: int, when: str
) -> None:
    add(http, remind=minutes)
    assert told(http) == f"Added the event “Dentist”, 26 December, with a reminder {when}"


def test_what_was_done_long_ago_is_there_when_asked_for(http: TestClient) -> None:
    add_task(http, "task-library", None, subject="Return library books", due="2026-10-05")
    add_task(http, "task-gone", None, subject="A slip", due="2026-10-05")
    session = {"started_at": "2026-10-05T09:00:00Z", "ended_at": "2026-10-05T09:40:00Z"}
    for task in ("library", "gone"):
        http.put(f"/api/tasks/task-{task}/done/2026-10-05")
        body = {"id": f"session-{task}", "task_id": f"task-{task}", "day": "2026-10-05"}
        assert http.post("/api/sessions", json=body | session).status_code == 200
    http.delete("/api/tasks/task-gone")
    assert state(http)["tasks"] == []  # finished too long ago for the state

    past = http.get("/api/past?first=2026-09-28&last=2026-11-01").json()
    about = {"day": "2026-10-05", "task_id": "task-library", "subject": "Return library books"}
    assert past == {"done": [about], "sessions": [{"id": "session-library", **about, **session}]}
    assert http.get("/api/past?first=2026-11-02&last=2026-11-29").json()["done"] == []
    for days in ("first=2026-10-01&last=2026-11-12", "first=2026-10-02&last=2026-10-01"):
        assert http.get(f"/api/past?{days}").status_code == 422
