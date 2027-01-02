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
    step = {"id": "subtask-novel", "task_id": "task-library", "name": "The novel"}
    http.post("/api/subtasks", json=step)
    session = {"started_at": "2026-10-05T09:00:00Z", "ended_at": "2026-10-05T09:40:00Z"}
    for task in ("library", "gone"):
        http.put(f"/api/tasks/task-{task}/done/2026-10-05")
        body = {"id": f"session-{task}", "task_id": f"task-{task}", "day": "2026-10-05"}
        body["subtask_id"] = "subtask-novel" if task == "library" else None
        assert http.post("/api/sessions", json=body | session).status_code == 200
    http.delete("/api/tasks/task-gone")
    assert state(http)["tasks"] == []  # finished too long ago for the state

    past = http.get("/api/past?first=2026-09-28&last=2026-11-01").json()
    about = {"day": "2026-10-05", "task_id": "task-library", "subject": "Return library books"}
    worked = {"id": "session-library", "first_id": None, **about, "subtask": "The novel", **session}
    assert past == {"done": [about], "sessions": [worked]}
    http.delete("/api/subtasks/subtask-novel")  # the work on it stays, without its name
    past = http.get("/api/past?first=2026-09-28&last=2026-11-01").json()
    assert past["sessions"] == [worked | {"subtask": None}]
    assert http.get("/api/past?first=2026-11-02&last=2026-11-29").json()["done"] == []
    for days in ("first=2026-10-01&last=2026-11-12", "first=2026-10-02&last=2026-10-01"):
        assert http.get(f"/api/past?{days}").status_code == 422


@pytest.mark.parametrize(
    ("repeat", "first", "falls", "not_on"),
    [
        ("month", "2027-01-05", ["2027-01-05", "2027-02-05"], ["2026-12-05", "2027-02-06"]),
        ("month", "2026-12-31", ["2027-01-31", "2027-02-28", "2027-03-31"], ["2027-03-28"]),
        ("year", "2026-03-14", ["2027-03-14", "2031-03-14"], ["2025-03-14", "2027-04-14"]),
        ("year", "2028-02-29", ["2029-02-28", "2032-02-29"], ["2032-02-28", "2029-03-01"]),
    ],
)
def test_by_month_and_by_year(
    http: TestClient, repeat: str, first: str, falls: list[str], not_on: list[str]
) -> None:
    assert add(http, day=first, repeat_days=repeat).status_code == 200
    assert [day for day in falls + not_on if titles_on(http, day)] == falls


def test_by_month_and_by_year_in_the_history(http: TestClient) -> None:
    add(http, title="Rent", day="2027-01-05", repeat_days="month", until="2027-12-31")
    assert told(http) == "Added the event “Rent”, every month on day 5 until 31 December"
    add(http, "event-birthday", title="Birthday", day="2027-03-14", repeat_days="year")
    assert told(http) == "Added the event “Birthday”, every year on 14 March"
    assert add(http, "event-wrong", repeat_days="week").status_code == 422


def cut(http: TestClient, day: str, instead: dict | None = None, *, later: bool = False):
    body = {"later": later, "instead": instead and {"id": "event-instead", **instead}}
    return http.post(f"/api/events/event-lecture/days/{day}", json=body)


ONCE = LECTURE | {"day": "2026-12-25", "repeat_days": None, "until": None}
LATER = LECTURE | {"day": "2026-12-25", "starts_at": "12:00", "ends_at": "13:00"}


def test_one_day_of_a_series_is_left_out(http: TestClient) -> None:
    add(http, "event-lecture", **LECTURE)
    for _ in range(2):
        assert cut(http, "2026-12-25").status_code == 200
    assert told(http) == "Took 25 December out of the event “DSA lecture”"
    cut(http, "2026-12-30")
    days = (WEDNESDAY, "2026-12-25", "2026-12-30", "2027-01-01")
    assert [bool(titles_on(http, day)) for day in days] == [True, False, False, True]
    assert state(http)["events"][0]["skip"] == "2026-12-25 2026-12-30"
    # No series any more, so nothing it could be left out of.
    assert edit(http, "event-lecture", repeat_days=None, until=None).json()["skip"] is None


def test_one_day_of_a_series_is_changed_and_that_undone(http: TestClient) -> None:
    add(http, "event-lecture", **LECTURE)
    for _ in range(2):  # the answer to the first one was lost
        assert cut(http, "2026-12-25", ONCE | {"place": "Lab 3"}).status_code == 200
    [lecture, instead] = state(http)["events"]
    assert (lecture["skip"], instead["day"], instead["place"]) == (
        *("2026-12-25", "2026-12-25", "Lab 3"),
    )
    assert titles_on(http, "2026-12-25") == ["DSA lecture"]
    [change, *_] = http.get("/api/changes").json()
    assert change["what"] == (
        "Changed the event “DSA lecture” on 25 December: 25 December, 10:00 to 11:00"
    )
    assert http.post(f"/api/changes/{change['id']}/undo").status_code == 200
    [lecture] = state(http)["events"]
    assert (lecture["skip"], lecture["place"]) == (None, "Hall 2")


def test_a_series_is_changed_from_a_day_on(http: TestClient) -> None:
    add(http, "event-lecture", **LECTURE)
    cut(http, WEDNESDAY)
    cut(http, "2026-12-30")
    assert cut(http, "2026-12-25", LATER, later=True).status_code == 200
    assert told(http) == (
        "Changed the event “DSA lecture” from 25 December on:"
        " on Wed, Fri until 29 January, 12:00 to 13:00"
    )
    # Before it nothing was left, so the first one is gone. The second leaves out the same days.
    [instead] = state(http)["events"]
    assert (instead["id"], instead["skip"]) == ("event-instead", "2026-12-30")
    assert (titles_on(http, WEDNESDAY), titles_on(http, "2027-01-01")) == ([], ["DSA lecture"])
    assert cut(http, "2026-12-25", LATER, later=True).status_code == 200  # sent twice
    assert len(state(http)["events"]) == 1


def test_a_series_ends_before_a_day(http: TestClient) -> None:
    add(http, "event-lecture", **LECTURE)
    cut(http, "2027-01-01", later=True)
    assert state(http)["events"][0]["until"] == "2026-12-31"
    cut(http, "2027-01-15", later=True)  # it had ended by then
    assert state(http)["events"][0]["until"] == "2026-12-31"
    for day in (WEDNESDAY, "2026-12-25", "2026-12-30"):
        cut(http, day)
    assert state(http)["events"] == []
    assert told(http) == "Deleted the event “DSA lecture”"
    assert cut(http, "2026-12-30").status_code == 200  # sent twice
    assert cut(http, "2026-12-30", ONCE).status_code == 404


def test_what_does_not_repeat_has_no_other_days(http: TestClient) -> None:
    add(http, "event-lecture")
    assert cut(http, "2026-12-26").status_code == 422
    assert http.post("/api/events/event-nothing/days/2026-12-26", json={}).status_code == 404


def test_nothing_is_cut_when_what_comes_instead_is_wrong(http: TestClient) -> None:
    add(http, "event-lecture", **LECTURE)
    assert cut(http, "2026-12-25", ONCE | {"ends_at": "10:00"}).status_code == 422
    assert titles_on(http, "2026-12-25") == ["DSA lecture"]


ANA = {"kind": "birthday", "title": "Ana", "day": "1999-03-14", "born": 1999, "repeat_days": "year"}
CALL = {
    **{"kind": "reminder", "title": "Call the bank", "day": "2026-12-26"},
    **{"starts_at": "17:00", "ends_at": "17:00", "remind": 0},
}


def test_an_event_can_have_notes(http: TestClient) -> None:
    add(http)
    assert (state(http)["events"][0]["kind"], state(http)["events"][0]["notes"]) == ("event", "")
    notes = "Bring the X-ray.\nhttps://example.com/visit?id=7"
    assert edit(http, notes=f" {notes}\n").json()["notes"] == notes
    assert told(http) == "Changed the notes of the event “Dentist”"
    assert edit(http, notes="").json()["notes"] == ""
    assert told(http) == "Deleted the notes of the event “Dentist”"
    assert edit(http, notes="x" * 5001).status_code == 422


def test_a_birthday_comes_every_year(http: TestClient) -> None:
    assert add(http, "event-ana", **ANA, remind=0).status_code == 200
    assert told(http) == (
        "Added the birthday “Ana”, every year on 14 March, with a reminder at 09:00 that day"
    )
    days = ("1999-03-14", "2027-03-14", "2027-03-15", "1998-03-14")
    assert [bool(titles_on(http, day)) for day in days] == [True, True, False, False]
    edit(http, "event-ana", day="2001-03-14", born=2001)
    assert told(http) == "Changed the birthday “Ana”"
    edit(http, "event-ana", day="2024-02-29", born=None)
    assert told(http) == "Moved the birthday “Ana”: every year on 29 February"
    assert titles_on(http, "2027-02-28") == ["Ana"]


def test_a_reminder_is_a_moment(http: TestClient) -> None:
    assert add(http, "event-call", **CALL).status_code == 200
    assert told(http) == "Added the reminder “Call the bank”, 26 December, 17:00"
    edit(http, "event-call", starts_at="18:30", ends_at="18:30")
    assert told(http) == "Moved the reminder “Call the bank”: 26 December, 18:30"
    assert add(http, "event-rent", **CALL | {"repeat_days": "month"}).status_code == 200
    # Only one day of it: the same as with any other series.
    later = CALL | {"id": "event-instead", "day": "2027-01-27"}
    http.post("/api/events/event-rent/days/2027-01-26", json={"instead": later})
    assert told(http) == ("Changed the reminder “Call the bank” on 26 January: 27 January, 17:00")


@pytest.mark.parametrize(
    "wrong",
    [
        ANA | {"repeat_days": "month"},
        ANA | {"repeat_days": None},
        ANA | {"until": "2030-01-01"},
        ANA | {"starts_at": "10:00", "ends_at": "11:00"},
        ANA | {"born": 2000},  # a year after the first one
        CALL | {"ends_at": "17:10"},
        CALL | {"starts_at": None, "ends_at": None},
        CALL | {"remind": None},
        CALL | {"remind": 10},
        CALL | {"born": 1999},
        {"born": 1999},
        {"kind": "party"},
    ],
)
def test_what_a_birthday_and_a_reminder_cannot_be(http: TestClient, wrong: dict) -> None:
    assert add(http, **wrong).status_code == 422
    assert state(http)["events"] == []


def test_the_kind_stays(http: TestClient) -> None:
    add(http, "event-call", **CALL)
    assert edit(http, "event-call", kind="event").status_code == 422
    assert edit(http, "event-call", ends_at="17:10").status_code == 422
