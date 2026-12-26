import sqlite3
from datetime import UTC, date, datetime

import pytest
from fastapi.testclient import TestClient
from helpers import INDIA, WEDNESDAY, add_task, set_clock, state

from oikos.days import day_of
from oikos.db import rows, write

TUESDAY = "2026-12-22"

pytestmark = pytest.mark.usefixtures("signed_in")


def add_habit(http: TestClient, habit_id: str = "habit-read", task_id: str | None = None, **more):
    body = {"id": habit_id, "name": "Reading", "per_week": 7, "task_id": task_id}
    return http.post("/api/habits", json=body | more)


def lit(http: TestClient) -> list[str]:
    return state(http)["habits"][0]["days"]


def done(http: TestClient) -> list[str]:
    return [row["day"] for row in state(http)["done"]]


@pytest.mark.parametrize(
    ("local", "day"),
    [
        ((2026, 12, 24, 1, 30), date(2026, 12, 23)),
        ((2026, 12, 24, 3, 59), date(2026, 12, 23)),
        ((2026, 12, 24, 4, 0), date(2026, 12, 24)),
        ((2027, 1, 1, 0, 5), date(2026, 12, 31)),
    ],
)
def test_the_day_ends_at_four(local: tuple[int, ...], day: date) -> None:
    assert day_of(datetime(*local, tzinfo=INDIA).astimezone(UTC), INDIA, {}) == day


def test_at_half_past_one_the_app_is_still_told_yesterday(http: TestClient) -> None:
    set_clock(http, 2026, 12, 24, 1, 30)
    assert state(http)["day"] == WEDNESDAY


@pytest.mark.parametrize("method", ["get", "post", "patch", "delete", "put"])
def test_everything_needs_a_login(http: TestClient, method: str) -> None:
    http.cookies.clear()
    path = {"get": "/api/state", "post": "/api/tasks", "put": f"/api/tasks/x/done/{TUESDAY}"}
    assert http.request(method, path.get(method, "/api/tasks/x")).status_code == 401


def test_adding_a_task_twice_saves_it_once(http: TestClient) -> None:
    assert add_task(http, subject="  Buy eggs ", repeat=None).json()["subject"] == "Buy eggs"
    assert add_task(http, subject="Buy eggs", repeat=None).is_success
    [task] = state(http)["tasks"]
    assert (task["subject"], task["repeat_days"], task["actor"]) == ("Buy eggs", None, "human")


@pytest.mark.parametrize(
    "wrong",
    [{"subject": "  "}, {"due": "soon"}, {"repeat": "7"}, {"repeat": ""}, {"actor": "agent:me"}],
)
def test_a_task_that_makes_no_sense_is_refused(http: TestClient, wrong: dict) -> None:
    assert add_task(http, **wrong).status_code == 422
    assert state(http)["tasks"] == []


def test_weekdays_are_put_in_order(http: TestClient) -> None:
    assert add_task(http, repeat="4022").json()["repeat_days"] == "024"


def test_editing_changes_only_what_was_sent(http: TestClient) -> None:
    add_task(http)
    edited = http.patch("/api/tasks/task-read", json={"subject": "Read 10 pages"}).json()
    assert (edited["subject"], edited["repeat_days"]) == ("Read 10 pages", "0123456")
    assert edited["due"] == "2026-12-01"


def test_one_tick_lights_task_and_habit_from_either_side(http: TestClient) -> None:
    add_task(http)
    add_habit(http, task_id="task-read")
    for path in (
        f"/api/tasks/task-read/done/{WEDNESDAY}",
        f"/api/habits/habit-read/ticks/{WEDNESDAY}",
    ):
        assert http.put(path).is_success
        assert http.put(path).is_success  # sent again after a lost answer
        assert (done(http), lit(http)) == ([WEDNESDAY], [WEDNESDAY])
        assert http.delete(path).is_success
        assert (done(http), lit(http)) == ([], [])


def test_a_habit_without_a_task_is_ticked_by_itself(http: TestClient) -> None:
    add_habit(http, "habit-gym0", name="Gym", per_week=4)
    http.put(f"/api/habits/habit-gym0/ticks/{TUESDAY}")
    assert lit(http) == [TUESDAY]


def test_a_habit_can_have_set_days(http: TestClient) -> None:
    def now(**change) -> tuple:
        answer = http.patch("/api/habits/habit-read", json=change) if change else None
        assert answer is None or answer.is_success
        [habit] = state(http)["habits"]
        return habit["per_week"], habit["repeat_days"], habit["task_id"]

    add_task(http)
    add_habit(http, per_week=5, repeat_days="420")
    assert now() == (3, "024", None)
    http.put(f"/api/habits/habit-read/ticks/{TUESDAY}")  # another day counts too
    assert lit(http) == [TUESDAY]
    assert now(name="Books") == (3, "024", None)
    assert now(repeat_days="16") == (2, "16", None)
    assert now(repeat_days="0123456") == (7, None, None)
    assert now(repeat_days="5") == (1, "5", None)
    assert now(repeat_days=None, per_week=1) == (1, None, None)
    # An older app only knows the number.
    assert now(repeat_days="024", per_week=3) == (3, "024", None)
    assert now(per_week=4) == (4, None, None)


def test_a_habit_that_follows_a_task_has_no_days_of_its_own(http: TestClient) -> None:
    add_task(http)
    add_habit(http, repeat_days="024")
    linked = http.patch("/api/habits/habit-read", json={"task_id": "task-read"}).json()
    assert (linked["per_week"], linked["repeat_days"]) == (3, None)
    refused = http.patch("/api/habits/habit-read", json={"repeat_days": "024"})
    assert refused.json()["detail"] == "A habit that follows a task has the days of that task."
    both = add_habit(http, "habit-both", task_id="task-read", repeat_days="024")
    assert both.status_code == 422
    alone = {"task_id": None, "repeat_days": "56"}
    assert http.patch("/api/habits/habit-read", json=alone).json()["per_week"] == 2


def test_a_new_link_lights_days_already_done_and_keeps_old_ones(http: TestClient) -> None:
    add_task(http)
    add_habit(http)
    http.put(f"/api/tasks/task-read/done/{WEDNESDAY}")
    http.put("/api/habits/habit-read/ticks/2026-12-20")
    http.patch("/api/habits/habit-read", json={"task_id": "task-read"})
    assert lit(http) == ["2026-12-20", WEDNESDAY]
    http.patch("/api/habits/habit-read", json={"task_id": None})
    assert lit(http) == ["2026-12-20", WEDNESDAY]


def test_only_a_repeating_task_can_light_a_habit(http: TestClient) -> None:
    add_task(http, "task-once", repeat=None)
    refused = add_habit(http, task_id="task-once")
    assert refused.status_code == 422
    assert refused.json()["detail"] == "Only a repeating task can light a habit."
    assert add_habit(http, task_id="no-such-task").status_code == 404
    assert state(http)["habits"] == []


@pytest.mark.parametrize("how", ["delete", "one-time"])
def test_losing_its_task_leaves_the_habit_tickable(http: TestClient, how: str) -> None:
    add_task(http)
    add_habit(http, task_id="task-read")
    http.put(f"/api/tasks/task-read/done/{TUESDAY}")
    if how == "delete":
        http.delete("/api/tasks/task-read")
    else:
        http.patch("/api/tasks/task-read", json={"repeat_days": None})
    assert state(http)["habits"][0]["task_id"] is None
    http.put(f"/api/habits/habit-read/ticks/{WEDNESDAY}")
    assert lit(http) == [TUESDAY, WEDNESDAY]


def test_undoing_a_deleted_task_gives_the_habit_its_task_back(
    http: TestClient, db: sqlite3.Connection
) -> None:
    add_task(http)
    add_habit(http, task_id="task-read")
    http.delete("/api/tasks/task-read")
    action = rows(db, "select action from change order by id desc limit 1")[0]["action"]
    with write(db, "human") as w:
        w.undo(action)
    now = state(http)
    assert [task["id"] for task in now["tasks"]] == ["task-read"]
    assert now["habits"][0]["task_id"] == "task-read"


def test_a_one_time_task_is_done_once(http: TestClient) -> None:
    add_task(http, repeat=None)
    http.put(f"/api/tasks/task-read/done/{TUESDAY}")
    http.put(f"/api/tasks/task-read/done/{WEDNESDAY}")
    assert done(http) == [TUESDAY]


def test_finished_one_time_tasks_leave_after_two_weeks(http: TestClient) -> None:
    add_task(http, "task-old1", repeat=None)
    add_task(http, "task-open", repeat=None)
    http.put("/api/tasks/task-old1/done/2026-12-02")
    assert {task["id"] for task in state(http)["tasks"]} == {"task-open"}
    set_clock(http, 2026, 12, 10, 12, 0)
    assert {task["id"] for task in state(http)["tasks"]} == {"task-old1", "task-open"}


def test_ticking_ahead_is_refused(http: TestClient) -> None:
    add_task(http)
    assert http.put("/api/tasks/task-read/done/2026-12-24").is_success  # a phone further east
    refused = http.put("/api/tasks/task-read/done/2026-12-25")
    assert (refused.status_code, refused.json()["detail"]) == (422, "That day has not come yet.")


def test_ticking_something_deleted_says_so(http: TestClient) -> None:
    add_task(http)
    http.delete("/api/tasks/task-read")
    assert http.delete("/api/tasks/task-read").is_success  # deleting twice is fine
    refused = http.put(f"/api/tasks/task-read/done/{WEDNESDAY}")
    assert (refused.status_code, refused.json()["detail"]) == (404, "This task was deleted.")


def test_habits_keep_their_place_on_the_street(http: TestClient) -> None:
    for n in range(3):
        add_habit(http, f"habit-00{n}")
    http.delete("/api/habits/habit-002")
    assert state(http)["next_position"] == 3
    add_habit(http, "habit-003")
    assert [h["position"] for h in state(http)["habits"]] == [0, 1, 3]


def test_a_refused_write_leaves_nothing_half_done(http: TestClient, db: sqlite3.Connection) -> None:
    add_task(http)
    add_habit(http)
    before = rows(db, "select * from change")
    bad = http.patch("/api/habits/habit-read", json={"name": "Books", "task_id": "no-such-task"})
    assert bad.status_code == 404
    assert state(http)["habits"][0]["name"] == "Reading"
    assert rows(db, "select * from change") == before


def test_a_task_is_planned_for_an_hour_of_its_day(http: TestClient) -> None:
    told = lambda: http.get("/api/changes").json()[0]["what"]  # noqa: E731
    day = lambda of: http.get(f"/api/summary?day={of}").json()["tasks"][0]  # noqa: E731
    edit = lambda **change: http.patch("/api/tasks/task-read", json=change)  # noqa: E731
    add_task(http, repeat=None, due="2026-12-24", starts_at="17:00", ends_at="18:30")
    assert told() == "Added the task “Read 30 pages”, for 24 December, 17:00 to 18:30"
    edit(starts_at="10:00", ends_at="11:30")
    assert told() == "Planned the task “Read 30 pages”, 10:00 to 11:30"
    edit(due=WEDNESDAY)
    assert told() == "Moved the task “Read 30 pages” to 23 December, 10:00 to 11:30"
    assert state(http)["tasks"][0]["starts_at"] == day(WEDNESDAY)["starts_at"] == "10:00"
    set_clock(http, 2026, 12, 24, 12, 0)
    assert (day("2026-12-24")["carried_over"], day("2026-12-24")["starts_at"]) == (True, None)
    edit(due="2026-12-24")
    assert day("2026-12-24")["starts_at"] == "10:00"
    edit(starts_at=None, ends_at=None)
    assert told() == "Took the hours off the task “Read 30 pages”"


@pytest.mark.parametrize(
    "wrong", [{"starts_at": "17:00"}, {"starts_at": "9:00", "ends_at": "10:00"}]
)
def test_a_task_needs_its_hours_whole(http: TestClient, wrong: dict) -> None:
    assert add_task(http, **wrong).status_code == 422
    add_task(http, starts_at="17:00", ends_at="18:00")
    assert http.patch("/api/tasks/task-read", json={"ends_at": "17:00"}).status_code == 422
    assert http.patch("/api/tasks/task-read", json={"starts_at": None}).status_code == 422
