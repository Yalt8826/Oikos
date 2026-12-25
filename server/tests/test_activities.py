import pytest
from fastapi.testclient import TestClient
from helpers import WEDNESDAY, set_clock, state


@pytest.fixture(autouse=True)
def someone(signed_in: None) -> None:
    pass


def log(http: TestClient, activity_id: str = "activity-dune", **more):
    body = {"id": activity_id, "kind": "watched", "title": "Dune", "day": WEDNESDAY}
    return http.post("/api/activities", json=body | more)


def edit(http: TestClient, **change):
    return http.patch("/api/activities/activity-dune", json=change)


def told(http: TestClient) -> str:
    return http.get("/api/changes").json()[0]["what"]


def test_an_activity_is_logged_once_changed_and_deleted(http: TestClient) -> None:
    for _ in range(2):  # the answer to the first one was lost
        assert log(http, starts_at="23:00", ends_at="01:30", place="PVR").status_code == 200
    assert told(http) == "Logged the activity “Dune”, watched on 23 December, 23:00 to 01:30"
    edit(http, starts_at=None, ends_at=None, kind="other")
    [dune] = state(http)["activities"]
    assert (dune["kind"], dune["starts_at"], dune["place"]) == ("other", None, "PVR")
    assert told(http) == "Changed the activity “Dune”"
    http.delete("/api/activities/activity-dune")
    assert state(http)["activities"] == []
    [change, *_] = http.get("/api/changes").json()
    assert change["what"] == "Deleted the activity “Dune”"
    http.post(f"/api/changes/{change['id']}/undo")
    assert len(state(http)["activities"]) == 1
    http.delete("/api/activities/activity-dune")
    assert edit(http, title="Dune 2").status_code == 404


def test_each_is_on_the_day_it_began(http: TestClient) -> None:
    log(http, "activity-gym", kind="trained", title="Gym", starts_at="18:00", ends_at="19:10")
    log(http, "activity-walk", kind="other", title="Walk")
    assert told(http) == "Logged the activity “Walk”, 23 December"
    log(http, "activity-game", kind="played", title="Elden Ring", day="2025-01-02")
    listed = http.get(f"/api/summary?day={WEDNESDAY}").json()["activities"]
    assert [activity["title"] for activity in listed] == ["Walk", "Gym"]
    assert state(http)["activities"][0]["title"] == "Elden Ring"


@pytest.mark.parametrize(
    "wrong",
    [
        {"title": " "},
        {"kind": "film"},
        {"starts_at": "20:00"},
        {"starts_at": "20:00", "ends_at": "20:00"},
        {"day": "2026-12-25"},  # it has not come yet
    ],
)
def test_what_an_activity_cannot_be(http: TestClient, wrong: dict) -> None:
    assert log(http, **wrong).status_code == 422
    log(http)
    assert edit(http, **wrong).status_code == 422
    assert state(http)["activities"][0]["title"] == "Dune"


def test_after_midnight_it_can_be_on_the_date_that_has_begun(http: TestClient) -> None:
    set_clock(http, 2026, 12, 24, 1, 0)  # still Wednesday in the app
    assert log(http, day="2026-12-24", starts_at="00:10", ends_at="00:50").status_code == 200
