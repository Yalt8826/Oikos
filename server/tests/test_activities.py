import pytest
from fastapi.testclient import TestClient
from helpers import WEDNESDAY, add_task, set_clock, state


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


TUESDAY = "2026-12-22"


def add_habit(http: TestClient, habit_id: str = "habit-gym", **more) -> None:
    http.post("/api/habits", json={"id": habit_id, "name": "Gym", "per_week": 4} | more)


def gym(http: TestClient, activity_id: str = "activity-dune", **more):
    return log(
        http, activity_id, **{"kind": "trained", "title": "Gym", "habit_id": "habit-gym"} | more
    )


def ticked(http: TestClient, habit: int = 0) -> list[str]:
    return state(http)["habits"][habit]["days"]


def test_an_activity_ticks_its_habit_and_takes_the_tick_along(http: TestClient) -> None:
    add_habit(http)
    add_habit(http, "habit-walk", name="Walk")
    gym(http)
    assert told(http) == "Logged the activity “Gym”, trained on 23 December, for the habit “Gym”"
    assert ticked(http) == [WEDNESDAY]
    edit(http, day=TUESDAY)
    assert ticked(http) == [TUESDAY]
    edit(http, habit_id="habit-walk")
    assert told(http) == "Made the activity “Gym” count for the habit “Walk”"
    assert (ticked(http), ticked(http, 1)) == ([], [TUESDAY])
    edit(http, habit_id=None)
    assert told(http) == "Made the activity “Gym” count for no habit"
    assert ticked(http, 1) == []
    edit(http, habit_id="habit-gym")
    http.delete("/api/activities/activity-dune")
    assert ticked(http) == []
    [change, *_] = http.get("/api/changes").json()
    http.post(f"/api/changes/{change['id']}/undo")
    assert ticked(http) == [TUESDAY]


def test_a_tick_stays_while_another_activity_counts_for_it(http: TestClient) -> None:
    add_habit(http)
    gym(http, starts_at="07:00", ends_at="08:00")
    gym(http, "activity-later", starts_at="18:00", ends_at="19:00")
    http.delete("/api/activities/activity-later")
    assert ticked(http) == [WEDNESDAY]
    http.delete("/api/activities/activity-dune")
    assert ticked(http) == []


def test_a_day_unticked_by_hand_is_left_alone(http: TestClient) -> None:
    add_habit(http)
    gym(http)
    http.delete(f"/api/habits/habit-gym/ticks/{WEDNESDAY}")
    edit(http, place="Cult")
    gym(http)  # sent again
    assert ticked(http) == []


def test_after_midnight_it_counts_for_the_evening_before(http: TestClient) -> None:
    add_habit(http)
    set_clock(http, 2026, 12, 24, 1, 30)
    gym(http, day="2026-12-24", starts_at="00:10", ends_at="01:10")
    assert ticked(http) == [WEDNESDAY]
    edit(http, starts_at="23:30")
    assert ticked(http) == ["2026-12-24"]
    http.put(f"/api/days/{WEDNESDAY}/end", json={"ended_at": "2026-12-23T20:00:00Z"})  # 01:30
    edit(http, starts_at="01:40", ends_at="02:10")
    assert ticked(http) == ["2026-12-24"]


def test_a_habit_that_follows_a_task_has_one_tick_with_it(http: TestClient) -> None:
    add_task(http, "task-gym", subject="Gym")
    add_habit(http, task_id="task-gym")
    gym(http)
    assert ticked(http) == [WEDNESDAY]
    assert state(http)["done"] == [{"task_id": "task-gym", "day": WEDNESDAY}]
    http.delete("/api/activities/activity-dune")
    assert state(http)["done"] == []


def test_an_activity_outlives_its_habit(http: TestClient) -> None:
    assert gym(http, habit_id="habit-nobody").status_code == 404
    add_habit(http)
    gym(http)
    http.delete("/api/habits/habit-gym")
    assert edit(http, day=TUESDAY).status_code == 200
    assert gym(http, "activity-late").json()["habit_id"] is None  # sent by a phone that was offline
    http.delete("/api/activities/activity-dune")
    assert [activity["id"] for activity in state(http)["activities"]] == ["activity-late"]
