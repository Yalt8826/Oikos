import base64
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from helpers import WEDNESDAY, set_clock, state
from test_agent_keys import NOW, as_agent

from oikos import agent_keys
from oikos.config import Settings

JPEG = b"\xff\xd8\xff\xe0 a picture of lunch"


@pytest.fixture(autouse=True)
def someone(signed_in: None) -> None:
    pass


@pytest.fixture
def hygeia(db: sqlite3.Connection) -> dict:
    return as_agent(agent_keys.add_key(db, "hygeia", NOW))


def log(http: TestClient, meal_id: str = "meal-lunch", text: str = "Dal, 2 rotis", **more):
    body = {"id": meal_id, "day": WEDNESDAY, "eaten_at": f"{WEDNESDAY}T07:40:00Z", "text": text}
    return http.post("/api/meals", json=body | more)


def count(http: TestClient, kcal: int = 620, meal_id: str = "meal-lunch", who=None, **more):
    return http.put(f"/api/meals/{meal_id}/count", json={"kcal": kcal, **more}, **(who or {}))


def only(http: TestClient) -> dict:
    [meal] = state(http)["meals"]
    return meal


def test_a_meal_waits_until_an_agent_counts_it(http: TestClient, hygeia: dict) -> None:
    log(http)
    log(http)  # the first answer was lost
    assert (only(http)["counted_by"], only(http)["asked_at"]) == (None, "2026-12-23T12:30:00Z")
    count(http, protein=24, carbs=90, fat=14, basis="2 medium rotis, 1 cup dal", who=hygeia)
    meal = only(http)
    assert [meal[n] for n in ("kcal", "protein", "carbs", "fat")] == [620, 24, 90, 14]
    assert (meal["counted_by"], meal["basis"]) == ("agent:hygeia", "2 medium rotis, 1 cup dal")
    [estimated] = state(http)["changes"]
    assert estimated["what"] == "Estimated 620 kcal for “Dal, 2 rotis”"
    assert estimated["routine"] is True


def test_what_was_typed_in_is_not_overwritten_by_a_late_answer(
    http: TestClient, hygeia: dict
) -> None:
    log(http)
    count(http, 500)
    refused = count(http, 620, who=hygeia)
    assert (refused.status_code, "already has numbers" in refused.json()["detail"]) == (422, True)
    assert (only(http)["kcal"], only(http)["counted_by"]) == (500, "human")
    assert count(http, 620, who=hygeia, replace=True).status_code == 200  # asked to correct it
    assert count(http, 550).status_code == 200  # by hand always
    assert only(http)["kcal"] == 550


def test_other_words_need_another_estimate(http: TestClient, hygeia: dict) -> None:
    log(http)
    count(http, basis="2 rotis", who=hygeia)
    set_clock(http, 2026, 12, 23, 19, 0)
    http.patch("/api/meals/meal-lunch", json={"text": "Dal, 3 rotis"})
    meal = only(http)
    assert (meal["kcal"], meal["basis"], meal["asked_at"]) == (None, "", "2026-12-23T13:30:00Z")
    count(http, 700)
    http.patch("/api/meals/meal-lunch", json={"text": "Dal, 3 rotis, curd"})
    assert only(http)["kcal"] == 700  # typed in, so it stays


def test_asking_again_starts_the_wait_anew(http: TestClient) -> None:
    log(http)
    set_clock(http, 2026, 12, 23, 21, 0)
    assert http.post("/api/meals/meal-lunch/ask").status_code == 200
    assert only(http)["asked_at"] == "2026-12-23T15:30:00Z"
    said = [change["what"] for change in http.get("/api/changes").json()]
    assert said == ["Asked again about “Dal, 2 rotis”", "Logged the meal “Dal, 2 rotis”"]


def test_an_estimate_is_asked_for_the_moment_a_meal_is_saved(
    http: TestClient, settings: Settings, hygeia: dict
) -> None:
    def asked() -> bool:
        there = settings.meal_flag.exists()
        settings.meal_flag.unlink(missing_ok=True)
        return there

    log(http)
    assert asked()
    count(http, who=hygeia)
    assert not asked()
    http.patch("/api/meals/meal-lunch", json={"text": "Dal, 3 rotis"})
    assert asked()
    http.post("/api/meals/meal-lunch/ask")
    assert asked()
    count(http, 500)
    http.patch("/api/meals/meal-lunch", json={"text": "Dal, 4 rotis"})
    assert not asked()  # typed in by hand, so it needs none
    body = {"id": "meal-tea", "day": WEDNESDAY, "eaten_at": f"{WEDNESDAY}T07:40:00Z", "text": "Tea"}
    http.post("/api/meals", json=body, **hygeia)
    assert not asked()  # who logs it for someone estimates it too


def test_a_photo_is_kept_beside_the_data_and_only_shown_to_who_may_see_it(
    http: TestClient, settings: Settings, hygeia: dict
) -> None:
    log(http, photo=base64.b64encode(JPEG).decode())
    assert only(http)["photo"] is True
    shown = http.get("/api/meals/meal-lunch/photo", **hygeia)
    assert (shown.content, shown.headers["content-type"]) == (JPEG, "image/jpeg")
    assert [file.name for file in settings.photo_dir.iterdir()] == ["meal-lunch.jpg"]
    http.cookies.clear()
    assert http.get("/api/meals/meal-lunch/photo").status_code == 401


@pytest.mark.parametrize("photo", ["not base64!", base64.b64encode(b"<svg>").decode()])
def test_only_a_picture_is_kept(http: TestClient, settings: Settings, photo: str) -> None:
    assert log(http, photo=photo).status_code == 422
    assert state(http)["meals"] == []
    assert not settings.photo_dir.exists()


def test_photos_there_is_none_of(http: TestClient) -> None:
    log(http)
    for meal_id in ("meal-lunch", "meal-nothing", "..%2Fdata%2Foikos.db"):
        assert http.get(f"/api/meals/{meal_id}/photo").status_code == 404


def test_a_request_can_only_be_so_large(http: TestClient) -> None:
    http.cookies.clear()
    assert log(http, photo="A" * (7 * 1024 * 1024)).status_code == 413


def test_numbers_that_cannot_be(http: TestClient) -> None:
    log(http)
    for wrong in ({"kcal": -1}, {"kcal": 20_001}, {"kcal": 500, "fat": -3}, {"protein": 20}):
        assert http.put("/api/meals/meal-lunch/count", json=wrong).status_code == 422
    assert count(http, meal_id="meal-nothing").status_code == 404


def test_the_app_keeps_two_weeks_and_whatever_still_waits(http: TestClient) -> None:
    log(http)
    log(http, "meal-dinner", "Rajma rice")
    count(http)
    assert len(http.get("/api/summary").json()["meals"]) == 2
    set_clock(http, 2027, 1, 10, 12, 0)
    assert [meal["id"] for meal in state(http)["meals"]] == ["meal-dinner"]


def test_older_days_are_added_up(http: TestClient) -> None:
    log(http)
    log(http, "meal-dinner", "Rajma rice")
    log(http, "meal-snack", "Curd")
    log(http, "meal-gone", "Logged twice")
    http.delete("/api/meals/meal-gone")
    count(http, 600, protein=20, carbs=90)
    count(http, 700, "meal-dinner", protein=25)
    log(http, "meal-early", "Tea", day="2026-12-20")
    set_clock(http, 2027, 1, 6, 12, 0)
    newest, oldest = {"day": WEDNESDAY}, {"day": "2026-12-20"}
    unknown = {"kcal": None, "protein": None, "carbs": None}
    assert state(http)["food_days"] == [oldest | {"meals": 1, "waiting": 1} | unknown]
    set_clock(http, 2027, 1, 7, 12, 0)
    sums = {"meals": 3, "waiting": 1, "kcal": 1300, "protein": 45, "carbs": 90}
    assert state(http)["food_days"][0] == newest | sums


def test_deleting_and_undoing(http: TestClient, tmp_path: Path) -> None:
    log(http, photo=base64.b64encode(JPEG).decode())
    http.delete("/api/meals/meal-lunch")
    assert state(http)["meals"] == []
    assert http.get("/api/meals/meal-lunch/photo").status_code == 404
    last = http.get("/api/changes").json()[0]["id"]
    http.post(f"/api/changes/{last}/undo")
    assert only(http)["photo"] is True
    assert http.get("/api/meals/meal-lunch/photo").content == JPEG


def plan(http: TestClient, plan_id: str = "plan-rajma", who: dict | None = None, **more):
    body = {"id": plan_id, "day": "2026-12-24", "at": "13:00", "text": "Rajma rice"}
    return http.post("/api/planned-meals", json=body | more, **(who or {}))


def eat(http: TestClient, plan_id: str = "plan-rajma", **more):
    body = {"day": WEDNESDAY, "eaten_at": f"{WEDNESDAY}T07:40:00Z"}
    return http.put(f"/api/planned-meals/{plan_id}/eaten", json=body | more)


def plans(http: TestClient) -> list[tuple]:
    return [(p["day"], p["at"], p["text"]) for p in state(http)["planned_meals"]]


def test_meals_are_planned_by_the_day_and_the_clock(http: TestClient) -> None:
    plan(http)
    assert plan(http).is_success  # sent again after a lost answer
    plan(http, "plan-anytime", at=None, text="Curd")
    plan(http, "plan-late", at="00:30", text="Maggi")  # late that night, so after dinner
    plan(http, "plan-today", day=WEDNESDAY, at="20:00", text="Dosa")
    plan(http, "plan-gone", day="2026-12-22", text="Poha")
    thursday = [("13:00", "Rajma rice"), ("00:30", "Maggi"), (None, "Curd")]
    assert plans(http) == [
        (WEDNESDAY, "20:00", "Dosa"),
        *(("2026-12-24", at, text) for at, text in thursday),
    ]
    assert state(http)["meals"] == []
    changed = {"day": "2026-12-25", "at": None}
    http.patch("/api/planned-meals/plan-rajma", json=changed)
    assert plans(http)[-1] == ("2026-12-25", None, "Rajma rice")
    http.delete("/api/planned-meals/plan-rajma")
    assert len(plans(http)) == 3
    gone = http.patch("/api/planned-meals/plan-rajma", json={"text": "Poha"})
    assert (gone.status_code, gone.json()["detail"]) == (404, "This planned meal was deleted.")


@pytest.mark.parametrize("wrong", [{"text": " "}, {"at": "25:00"}, {"day": "soon"}])
def test_a_plan_that_makes_no_sense_is_refused(http: TestClient, wrong: dict) -> None:
    assert plan(http, **wrong).status_code == 422
    assert plans(http) == []


def test_a_planned_meal_is_eaten_once(http: TestClient, settings: Settings) -> None:
    plan(http, day=WEDNESDAY)
    assert not settings.meal_flag.exists()  # nothing to estimate before it is eaten
    assert eat(http).is_success
    assert settings.meal_flag.exists()
    count(http, 640, "plan-rajma")
    eat(http, eaten_at=f"{WEDNESDAY}T09:00:00Z")  # from another device
    meal = only(http)
    assert (meal["id"], meal["text"], meal["kcal"]) == ("plan-rajma", "Rajma rice", 640)
    assert (meal["eaten_at"], plans(http)) == (f"{WEDNESDAY}T07:40:00Z", [])
    http.delete("/api/meals/plan-rajma")
    eat(http)  # sent late: the meal was deleted since, so it stays away
    assert state(http)["meals"] == []
    assert eat(http, "plan-none").status_code == 404


def test_eaten_on_a_phone_that_did_not_know_the_plan_was_deleted(http: TestClient) -> None:
    plan(http)
    http.delete("/api/planned-meals/plan-rajma")
    eat(http)
    assert only(http)["text"] == "Rajma rice"


def test_that_it_was_eaten_can_be_taken_back(http: TestClient) -> None:
    plan(http, day=WEDNESDAY)
    eat(http)
    [eaten] = [c for c in http.get("/api/changes").json() if c["what"].startswith("Logged")]
    assert http.post(f"/api/changes/{eaten['id']}/undo").is_success
    assert (state(http)["meals"], len(plans(http))) == ([], 1)
    eat(http, eaten_at=f"{WEDNESDAY}T08:00:00Z")
    assert (only(http)["eaten_at"], plans(http)) == (f"{WEDNESDAY}T08:00:00Z", [])


def test_plans_in_words(http: TestClient) -> None:
    plan(http)
    path = "/api/planned-meals/plan-rajma"
    http.patch(path, json={"at": None})
    http.patch(path, json={"text": "Rajma, 2 rotis"})
    http.delete(path)
    assert [change["what"] for change in http.get("/api/changes").json()][::-1] == [
        "Planned the meal “Rajma rice” for 24 December, 13:00",
        "Moved the planned meal “Rajma rice” to 24 December",
        "Changed the planned meal “Rajma rice” to “Rajma, 2 rotis”",
        "Deleted the planned meal “Rajma, 2 rotis”",
    ]
