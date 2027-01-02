"""The agents' command, run against a real server over a real connection."""

import base64
import importlib.util
import io
import os
import re
import runpy
import shutil
import sqlite3
import sys
import threading
import time
from collections.abc import Callable, Iterator
from datetime import UTC, datetime
from pathlib import Path

import pytest
import uvicorn

from oikos import agent_keys, meals
from oikos.app import create_app
from oikos.config import Settings
from oikos.db import connect, rows, write
from oikos.request import get_now

SCRIPT = Path(__file__).parents[2] / "agents" / "oikos" / "scripts" / "oikos.py"
_spec = importlib.util.spec_from_file_location("oikos_command", SCRIPT)
command = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(command)

# 18:00 on a Wednesday in India.
NOW = datetime(2026, 12, 23, 12, 30, tzinfo=UTC)

Run = Callable[..., str]


@pytest.fixture
def server(settings: Settings) -> Iterator[str]:
    app = create_app(settings)
    app.dependency_overrides[get_now] = lambda: NOW
    running = uvicorn.Server(uvicorn.Config(app, port=0, log_level="warning"))
    thread = threading.Thread(target=running.run)
    thread.start()
    while not running.started:
        time.sleep(0.01)
    yield f"http://127.0.0.1:{running.servers[0].sockets[0].getsockname()[1]}"
    running.should_exit = True
    thread.join()


@pytest.fixture
def data(settings: Settings, server: str) -> Iterator[sqlite3.Connection]:
    db = connect(settings.database)
    yield db
    db.close()


@pytest.fixture
def run(
    server: str,
    data: sqlite3.Connection,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> Run:
    """Runs a command as Noesis and gives back what it printed."""
    monkeypatch.setenv("OIKOS_URL", server)
    monkeypatch.setenv("OIKOS_KEY", agent_keys.add_key(data, "noesis", NOW))
    monkeypatch.setenv("TZ", "Asia/Kolkata")
    time.tzset()
    monkeypatch.setattr(command, "datetime", _Clock)

    def run(*arguments: str, fails: bool = False) -> str:
        assert command.main(list(arguments)) == (1 if fails else 0)
        shown = capsys.readouterr()
        return shown.err if fails else shown.out

    return run


class _Clock(datetime):
    @classmethod
    def now(cls, tz=None):
        return NOW.astimezone(tz)


def id_of(shown: str, name: str) -> str:
    """The id at the end of the line with this name, as an agent reads it."""
    return next(line for line in shown.splitlines() if name in line).split(" | ")[-1]


def test_a_task_from_asking_to_undoing(run: Run, data: sqlite3.Connection) -> None:
    said = run("add-task", "Buy", "eggs", "--for", "tomorrow")
    assert said.startswith("Added the task “Buy eggs”, for 24 December. To take it back: undo ")
    [task] = rows(data, "select subject, due, actor from task")
    assert task == {"subject": "Buy eggs", "due": "2026-12-24", "actor": "agent:noesis"}

    eggs = id_of(run("tasks"), "Buy eggs")
    assert "Renamed" in run("edit-task", eggs, "--subject", "Buy 12 eggs", "--for", "today")
    assert run("done", eggs).startswith("Ticked “Buy 12 eggs”.")
    assert run("done", eggs) == "Nothing was changed, it is already like that.\n"
    assert re.search(r"\[x\] Buy 12 eggs \| by noesis", run("today"))

    change = said.split()[-1]
    assert "changed again" in run("undo", change, fails=True)
    assert run("undo", id_of(run("changes"), "Ticked")).startswith("Taken back: Ticked")
    assert "[ ] Buy 12 eggs" in run("today")


def test_a_day_is_shown_whole(run: Run, data: sqlite3.Connection) -> None:
    with write(data, "human", NOW) as w:
        values = {"id": "the-users-task", "subject": "Thesis", "due": "2026-12-21"}
        w.insert("task", {**values, "repeat_days": None})
    run("add-task", "Read 30 pages", "--every", "day")
    read = id_of(run("tasks"), "Read")
    run("add-habit", "Reading", "--per-week", "5", "--follows", read)
    run("done", read)
    run("log-session", read, "--minutes", "75", "--note", "Chapter 5")
    run("note", read, "Skip", "page 40")
    shown = run("today")
    for line in (
        "Wednesday 23 December 2026 (today)",
        "Tasks, 1 of 2 done",
        "[x] Read 30 pages | every day | by noesis",
        "[ ] Thesis | since 2026-12-21 | by user | the-user",
        "[x] Reading | 1 of 5 this week | by noesis",
        "Sessions, 1 h 15 min",
        "- 16:45-18:00 | Read 30 pages | 1 h 15 min | note: Chapter 5 | by noesis",
        "- Read 30 pages | Skip page 40 | by noesis",
    ):
        assert line in shown
    assert "Tasks, 0 of 1 done" in run("summary", "yesterday")
    assert "note: Chapter 5" in run("task", read)


def test_days_and_repeats_by_name(run: Run, data: sqlite3.Connection) -> None:
    for number, given in enumerate(
        (("--for", "friday"), ("--for", "wed"), ("--every", "mon,sun"), ("--every", "weekdays"))
    ):
        run("add-task", f"Task {number}", *given)
    assert [tuple(row.values()) for row in rows(data, "select due, repeat_days from task")] == [
        ("2026-12-25", None),
        ("2026-12-30", None),  # the coming one: today would be "today"
        ("2026-12-23", "06"),
        ("2026-12-23", "01234"),
    ]
    assert "is not a day" in run("add-task", "X", "--for", "someday", fails=True)
    assert "is not a repeat" in run("add-task", "X", "--every", "fortnight", fails=True)
    assert "is not a day" in run("summary", "friday", fails=True)  # past or coming?


def test_the_timer_and_work_on_another_day(run: Run, data: sqlite3.Connection) -> None:
    run("add-task", "Thesis")
    thesis = id_of(run("tasks"), "Thesis")
    assert run("start", thesis).startswith("Started a session on “Thesis”.")
    assert run("stop", "--note", "Intro done").startswith("Ended the session on “Thesis”.")
    assert run("stop", fails=True) == "No session is running.\n"
    run("log-session", thesis, "--minutes", "30", "--day", "yesterday", "--at", "01:30")
    assert rows(data, "select day, started_at, note from session order by started_at") == [
        {"day": "2026-12-22", "started_at": "2026-12-22T20:00:00Z", "note": ""},
        {"day": "2026-12-23", "started_at": "2026-12-23T12:30:00Z", "note": "Intro done"},
    ]
    early = ("log-session", thesis, "--minutes", "30")
    assert "--at" in run(*early, "--day", "yesterday", fails=True)
    assert "in the future" in run(*early, "--at", "17:45", fails=True)


def test_a_night_after_the_day_was_ended_by_hand(run: Run, data: sqlite3.Connection) -> None:
    data.execute(
        "insert into day_end values ('2026-12-22', '2026-12-22T19:40:00Z', 'human', 'whenever')"
    )
    run("add-task", "Thesis")
    thesis = id_of(run("tasks"), "Thesis")
    for at in ("01:05", "01:30"):  # it was ended at 01:10
        refused = at == "01:05"
        said = run("log-session", thesis, "--minutes", "20", "--at", at, fails=refused)
        assert ("in the future" in said) == refused
    assert rows(data, "select day, started_at from session") == [
        {"day": "2026-12-23", "started_at": "2026-12-22T20:00:00Z"}
    ]
    assert "Ended by hand at 01:10" in run("summary", "yesterday")


def test_longer_text_comes_from_standard_input(run: Run, monkeypatch: pytest.MonkeyPatch) -> None:
    run("add-task", "Thesis")
    thesis = id_of(run("tasks"), "Thesis")
    monkeypatch.setattr("sys.stdin", io.StringIO('Costs $5,\nsays "Rao"'))
    run("note", thesis, "-")
    shown = run("task", thesis)
    assert 'Costs $5,\nsays "Rao"' in shown
    note = id_of(shown, 'says "Rao"')
    assert run("edit-note", note, "Free after all").startswith("Changed a note on “Thesis”.")
    assert run("delete", note).startswith("Deleted a note on “Thesis”.")


def test_a_named_link_stays_whole(run: Run) -> None:
    run("add-task", "Thesis")
    thesis = id_of(run("tasks"), "Thesis")
    link = "[2.1 Entropy](https://anagnosis.yalt8826.com/open/c1/p2)"
    run("note", thesis, link)
    assert link in run("task", thesis)
    assert link in run("today")


def test_tags_and_a_photo_in_the_notebook(run: Run) -> None:
    run("write", "Heaps", "--tag", "DSA", "--tag", "to read")
    picture = b"\xff\xd8\xff a board"
    photo = base64.b64encode(picture).decode()
    note = {"id": "note-board", "text": "The board", "written_at": "2026-12-23T12:00:00Z"}
    command.ask("POST", "/notes", {**note, "tags": ["DSA"], "photo": photo})
    assert "- The board | has a photo | tags: DSA" in run("today")
    shown = run("notebook", "--tag", "TO READ")
    assert "Heaps | tags: DSA, to read | by noesis" in shown
    assert "The board" not in shown
    assert "Tags in use: DSA, to read" in shown
    heaps, board = id_of(shown, "Heaps"), id_of(run("notebook"), "The board")
    assert run("tag-note", heaps, "exam").startswith("Tagged the note “Heaps”: exam.")
    assert run("tag-note", heaps, "nothing").startswith("Untagged the note “Heaps”.")
    saved = Path(re.search(r"/\S+\.jpg", run("note-photo", board))[0])
    assert saved.read_bytes() == picture
    saved.unlink()
    assert "no photo" in run("note-photo", heaps, fails=True)


def test_the_notebook(run: Run) -> None:
    assert run("write", "Ask about", "the room").startswith("Wrote the note “Ask about the room”.")
    run("write", "Rent is due on the 5th")
    assert "- Ask about the room | by noesis" in run("today")
    shown = run("notebook", "--find", "ROOM")
    assert "Rent" not in shown
    assert "1 of 1 shown" in shown
    room = id_of(shown, "the room")
    assert run("edit-note", room, "Ask about both").startswith("Changed the note “Ask about both”")
    assert run("delete", room).startswith("Deleted the note “Ask about both”.")
    assert "1 of 1 shown" in run("notebook", "--most", "1")


FOOD = ("--kcal", "410", "--protein", "18", "--carbs", "66", "--fat", "5")


def test_a_meal_is_logged_and_estimated(run: Run) -> None:
    logged = run("log-meal", "2 rotis,", "dal", "--at", "13:10")
    assert logged.startswith("Logged the meal “2 rotis, dal”.")
    shown = run("waiting")
    assert "- 13:10 | 2 rotis, dal | waiting for an estimate" in shown
    meal = id_of(shown, "dal")
    counted = run("estimate", meal, *FOOD, "--basis", "1 cup dal")
    assert counted.startswith("Estimated 410 kcal for “2 rotis, dal”.")
    assert run("waiting") == "No meal waits for an estimate.\n"
    today = run("today")
    assert "Meals, 410 kcal and 18 g protein\n" in today
    line = "estimated 410 kcal, 18 g protein, 66 g carbs, 5 g fat | 1 cup dal | by noesis"
    assert line in today
    assert "already has numbers" in run("estimate", meal, *FOOD, "--basis", "", fails=True)
    run("estimate", meal, *FOOD, "--basis", "asked to correct it", "--replace")
    run("edit-meal", meal, "3 rotis, dal")
    assert "0 kcal and 0 g protein, 1 waiting for an estimate" in run("today")


def test_meals_are_planned_and_then_eaten(run: Run, data: sqlite3.Connection) -> None:
    assert run("planned-meals") == "No meals are planned.\n"
    said = run("plan-meal", "Rajma", "rice", "--for", "tomorrow", "--at", "13:00")
    assert said.startswith("Planned the meal “Rajma rice” for ")
    assert "- 13:00 | Rajma rice | by noesis | " in run("planned-meals")
    assert "Rajma" not in run("today")
    rajma = id_of(run("planned-meals"), "Rajma")
    assert run("edit-planned-meal", rajma, "--for", "today", "--at", "never").startswith("Moved")
    assert "Meals planned, not eaten yet\n- any time | Rajma rice" in run("today")
    assert "Say what to change" in run("edit-planned-meal", rajma, fails=True)
    assert "log-meal" in run("plan-meal", "Poha", "--for", "yesterday", fails=True)
    assert run("ate", rajma).startswith("Logged the meal “Rajma rice”.")
    assert "Rajma rice | waiting for an estimate" in run("waiting")
    assert run("estimate", rajma, *FOOD, "--basis", "1 bowl").startswith("Estimated 410 kcal")
    assert run("planned-meals") == "No meals are planned.\n"
    run("plan-meal", "Dosa")
    dosa = id_of(run("planned-meals"), "Dosa")
    assert run("delete", dosa).startswith("Deleted the planned meal “Dosa”.")


def test_a_meals_photo(run: Run, server: str, data: sqlite3.Connection, tmp_path: Path) -> None:
    picture = b"\xff\xd8\xff a bowl"
    key = agent_keys.add_key(data, "hygeia", NOW)
    os.environ["OIKOS_KEY"] = key
    command.ask(
        "POST",
        "/meals",
        {
            "id": "meal-lunch",
            "day": "2026-12-23",
            "eaten_at": "2026-12-23T07:00:00Z",
            "text": "Rice bowl",
            "photo": base64.b64encode(picture).decode(),
        },
    )
    assert "Rice bowl | has a photo | waiting" in run("waiting")
    saved = Path(run("meal-photo", "meal-lunch").split(" in ")[1].split(". Delete")[0])
    assert saved.read_bytes() == picture
    saved.unlink()
    run("log-meal", "Curd")
    assert "has no photo" in run("meal-photo", id_of(run("waiting"), "Curd"), fails=True)


@pytest.fixture
def start_hygeia(
    server: str, data: sqlite3.Connection, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> Callable[..., tuple[int, int]]:
    """Her start as systemd does it, with a Hermes that estimates everything there is, but may not
    reach its gateway the first few times. Gives the exit code and how often Hermes was started."""
    profile, tools = tmp_path / "hygeia", tmp_path / "bin"
    skill = profile / "skills" / "productivity" / "oikos" / "scripts"
    skill.mkdir(parents=True)
    tools.mkdir()
    shutil.copy(SCRIPT, skill)
    key = agent_keys.add_key(data, "hygeia", NOW)
    (profile / ".env").write_text(f"OTHER=1\nOIKOS_URL={server}\nOIKOS_KEY={key}\n")
    runner = runpy.run_path(str(SCRIPT.parents[2] / "hygeia" / "estimate_meals.py"))
    runner["main"].__globals__["PAUSES"] = (0.01, 0.01)
    monkeypatch.setenv("PATH", f"{tools}:/usr/bin:/bin")
    monkeypatch.setattr("sys.argv", ["estimate_meals.py", str(profile)])
    started = tmp_path / "started"

    def start(failures: int = 0) -> tuple[int, int]:
        started.write_text("")
        (tools / "hermes").write_text(
            f"""#!/bin/sh
echo "$1 $2 $3" >> {started}
[ $(wc -l < {started}) -gt {failures} ] || exit 1
export OIKOS_URL={server} OIKOS_KEY={key}
oikos="{sys.executable} {skill}/oikos.py"
for id in $($oikos waiting | grep '^- ' | sed 's/.* //'); do
    $oikos estimate $id --kcal 100 --protein 5 --carbs 9 --fat 3 --basis usual
done
"""
        )
        (tools / "hermes").chmod(0o700)
        code = runner["main"]()
        starts = started.read_text().splitlines()
        assert set(starts) <= {"-p hygeia -z"}
        return code, len(starts)

    return start


def log_meals(data: sqlite3.Connection, photos: Path, *names: str) -> None:
    with write(data, "human", NOW) as w:
        for name in names:
            meal = {"id": f"meal-{name}", "day": "2026-12-23", "text": name, "eaten_at": w.now}
            meals.add_meal(w, meal, None, photos)


def test_hygeia_is_started_once_for_all_that_waits(
    start_hygeia: Callable[..., tuple[int, int]], data: sqlite3.Connection, tmp_path: Path
) -> None:
    assert start_hygeia() == (0, 0)  # nothing waits, so no model is called
    log_meals(data, tmp_path, "Idli", "Sambar")
    assert start_hygeia() == (0, 1)
    counted = rows(data, "select kcal, counted_by from meal")
    assert counted == [{"kcal": 100, "counted_by": "agent:hygeia"}] * 2


def test_hygeia_is_started_again_when_a_meal_still_waits(
    start_hygeia: Callable[..., tuple[int, int]], data: sqlite3.Connection, tmp_path: Path
) -> None:
    log_meals(data, tmp_path, "Idli")
    assert start_hygeia(failures=3) == (1, 3)  # no more than three times
    assert rows(data, "select kcal from meal") == [{"kcal": None}]
    assert start_hygeia(failures=1) == (0, 2)
    assert rows(data, "select kcal from meal") == [{"kcal": 100}]


def test_rounds_are_one_session(run: Run, data: sqlite3.Connection) -> None:
    run("add-task", "Thesis")
    task = id_of(run("tasks"), "Thesis")
    run("start", task)
    [first] = rows(data, "select id, task_id, day from session")
    data.execute("update session set note = 'Intro', ended_at = started_at")
    with write(data, "human", NOW) as w:
        nothing = {"subtask_id": None, "ended_at": None, "note": ""}
        later = {"id": "round-two", "first_id": first["id"], "started_at": "2026-12-23T09:31:00Z"}
        w.insert("session", {**first, **nothing, **later})
    assert run("today").count("| 2 rounds | note: Intro") == 1
    run("stop", "--note", "Method")
    assert rows(data, "select note from session order by first_id is not null") == [
        {"note": "Intro\nMethod"},
        {"note": ""},
    ]
    assert run("task", task).count("2 rounds") == 1


def test_subtasks(run: Run) -> None:
    run("add-task", "Problem", "set", "3")
    task = id_of(run("tasks"), "Problem set 3")
    said = run("add-subtask", task, "Question", "1")
    assert said.startswith("Added the subtask “Question 1” of “Problem set 3”.")
    run("add-subtask", task, "Question 2")
    first = id_of(run("task", task), "Question 1")
    run("log-session", task, "--minutes", "40", "--subtask", first)
    run("note", task, "Sign error")
    shown = run("task", task)
    assert "for Question 1" in shown
    assert run("link", id_of(shown, "Sign error"), first).startswith("Marked a note")
    ticked = run("tick-subtask", first)
    assert ticked.startswith("Ticked the subtask “Question 1” of “Problem set 3”.")
    today = run("today")
    assert "Problem set 3 | 1 of 2 subtasks done" in today
    assert "Problem set 3 | for Question 1 | Sign error" in today
    assert "[x] Question 1 | done 2026-12-23" in run("task", task)
    run("untick-subtask", first)
    run("link", id_of(shown, "Sign error"), "nothing")
    assert "0 of 2 subtasks done" in run("today")
    run("add-task", "Another")
    other = id_of(run("tasks"), "Another")
    assert "belongs to another task" in run("start", other, "--subtask", first, fails=True)


def test_ids_are_never_guessed(run: Run, data: sqlite3.Connection) -> None:
    with write(data, "human", NOW) as w:
        for row_id in ("thesis-one", "thesis-two"):
            values = {"id": row_id, "subject": row_id, "due": "2026-12-23", "repeat_days": None}
            w.insert("task", values)
    shown = run("tasks")
    assert id_of(shown, "thesis-one") == "thesis-o"
    assert "Look it up first" in run("done", "buy-eggs", fails=True)
    assert "Look it up first" in run("done", "th", fails=True)
    assert "More than one task" in run("done", "thesis-", fails=True)
    assert "Look it up first" in run("tick", "thesis-one", fails=True)  # a task is not a habit


def test_what_goes_wrong_is_said(
    run: Run, data: sqlite3.Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert "subject" in run("add-task", "x" * 201, fails=True)
    agent_keys.revoke_key(data, "noesis", NOW)
    assert run("today", fails=True) == "This agent key is wrong or was revoked.\n"
    monkeypatch.setattr(command.time, "sleep", lambda _: None)
    monkeypatch.setenv("OIKOS_URL", "http://127.0.0.1:9")
    assert "cannot be reached" in run("today", fails=True)
    for unsafe in ("http://oikos.example.com", "file://localhost/etc", "ftp://localhost"):
        monkeypatch.setenv("OIKOS_URL", unsafe)
        assert "https://" in run("today", fails=True)
    monkeypatch.delenv("OIKOS_URL")
    assert "Load the oikos skill" in run("today", fails=True)


def test_every_command_in_the_skill_exists() -> None:
    skill = (SCRIPT.parents[1] / "SKILL.md").read_text()
    table = [line for line in skill.splitlines() if line.startswith("| ") and "`" in line]
    named = {word for line in table for word in re.findall(r"`([a-z][a-z-]+)(?: |`)", line)}
    commands = command._parser()._subparsers._group_actions[0].choices
    assert set(commands) - named == set()
    assert named - set(commands) - {"weekdays", "day", "mon"} == set()


def test_events_from_the_command(run: Run, data: sqlite3.Connection) -> None:
    run("add-event", "Dentist", "--for", "saturday", "--at", "11:00", "--to", "11:45")
    said = run(
        *("add-event", "DSA", "lecture", "--at", "10:00", "--every", "mon,wed"),
        *("--until", "2027-01-29", "--place", "Hall 2", "--label", "College"),
    )
    assert "Added the event “DSA lecture”, on Mon, Wed until 29 January, 10:00 to 11:00" in said
    listed = run("events")
    assert "Saturday 26 December 2026" in listed
    assert listed.count("DSA lecture") == 4
    assert "- 10:00-11:00 | DSA lecture | at Hall 2 | College | every Mon, Wed" in run("today")
    dentist = rows(data, "select id from event where title = 'Dentist'")[0]["id"]
    # Moved, it stays as long as it was.
    assert "26 December, 12:30 to 13:15" in run("edit-event", dentist, "--at", "12:30")
    assert "26 December" in run("edit-event", dentist, "--at", "all-day")
    assert "1 of 2 events" in run("events", "--find", "dentist")
    run("delete", dentist)
    assert "Dentist" not in run("events")


def test_reminders_from_the_command(run: Run, data: sqlite3.Connection) -> None:
    lecture = ("add-event", "DSA", "lecture", "--at", "10:00", "--for", "friday")
    assert "10:00 to 11:00, with a reminder 10 min before" in run(*lecture)
    assert "| reminder 10 min before | by" in run("events", "--find", "lecture")
    call = ("add-event", "Call", "the", "bank", "--at", "17:00", "--to", "17:10", "--remind", "0")
    assert "with a reminder when it starts" in run(*call)
    assert "| reminder at its start | by" in run("events", "--find", "bank")
    assert "reminder" not in run(*("add-event", "Lab", "--at", "14:00", "--remind", "never"))
    # Whole days are quiet unless asked for.
    assert "reminder" not in run("add-event", "Holi")
    assert "at 09:00 the day before" in run("add-event", "Hampi", "trip", "--remind", "1d")
    assert "| reminder 1 d before 09:00 |" in run("events", "--find", "hampi")
    trip_id = rows(data, "select id from event where title = 'Hampi trip'")[0]["id"]
    assert "Took the reminder off" in run("edit-event", trip_id, "--remind", "never")
    assert "Use 10m, 1h, 1d or never" in run("edit-event", trip_id, "--remind", "soon", fails=True)


def test_birthdays_reminders_and_notes_from_the_command(run: Run, data: sqlite3.Connection) -> None:
    said = run("add-birthday", "Ana", "--on", "1999-03-14", "--notes", "Likes tea")
    assert "every year on 14 March, with a reminder at 09:00 that day" in said
    assert (
        "- all day | Ana | birthday | born 1999 | every year on 03-14 | reminder at 09:00 | "
        in (run("events", "--find", "birthday"))
    )
    assert "Use 1999-03-14, or 03-14" in run("add-birthday", "Ben", "--on", "March", fails=True)
    run("add-birthday", "Ben", "--on", "02-29", "--remind", "1d")
    [ben] = rows(data, "select * from event where title = 'Ben'")
    assert (ben["day"], ben["born"], ben["remind"]) == ("2024-02-29", None, 1440)
    run("edit-event", ben["id"], "--on", "2000-02-29")
    [ben] = rows(data, "select * from event where title = 'Ben'")
    assert (ben["day"], ben["born"]) == ("2000-02-29", 2000)

    said = run("add-reminder", "Call", "the", "bank", "--at", "17:00", "--for", "saturday")
    assert "Added the reminder “Call the bank”, 26 December, 17:00." in said
    assert "- 17:00 | Call the bank | reminder | by" in run("events", "--find", "bank")
    [call] = rows(data, "select id from event where title = 'Call the bank'")
    assert "26 December, 18:00" in run("edit-event", call["id"], "--at", "18:00")
    said = run("edit-event", call["id"], "--notes", "https://example.com/help")
    assert "Changed the notes of the reminder “Call the bank”" in said
    assert "| notes: https://example.com/help |" in run("events", "--find", "example.com")
    assert "Only a birthday has --on" in run("edit-event", call["id"], "--on", "03-14", fails=True)
    run("add-reminder", "Water", "the", "plants", "--at", "9:00", "--every", "sunday")
    assert run("events").count("Water the plants") == 2


def test_one_day_of_a_series_from_the_command(run: Run, data: sqlite3.Connection) -> None:
    lecture = ("add-event", "DSA", "lecture", "--at", "10:00", "--every", "mon,wed", "--label")
    run(*lecture, "College")
    [event_id] = [row["id"] for row in rows(data, "select id from event")]
    said = run("edit-event", event_id, "--only", "monday", "--at", "12:00", "--place", "Lab 3")
    assert "Changed the event “DSA lecture” on 28 December: 28 December, 12:00 to 13:00" in said
    assert "Took 30 December out of" in run("delete", event_id, "--only", "2026-12-30")
    later = run("edit-event", event_id, "--from", "2027-01-06", "--every", "wed", "--at", "09:00")
    assert "from 6 January on: every Wednesday, 09:00 to 10:00" in later

    lines = [line for line in run("events", "--days", "22").splitlines() if "DSA" in line]
    assert [line.split(" | ")[0] for line in lines] == [
        *("- 10:00-11:00", "- 12:00-13:00", "- 10:00-11:00", "- 09:00-10:00", "- 09:00-10:00"),
    ]
    assert all("College" in line for line in lines)
    assert "does not take place on 2026-12-30" in run(
        "delete", event_id, "--only", "2026-12-30", fails=True
    )
    [moved] = rows(data, "select id from event where place = 'Lab 3'")
    assert "Only an event that repeats" in run(
        "delete", moved["id"], "--only", "monday", fails=True
    )
    run("add-task", "Read", "--every", "day")
    [task] = rows(data, "select id from task")
    assert "Only an event that repeats" in run("delete", task["id"], "--only", "monday", fails=True)


def test_events_by_month_and_year_from_the_command(run: Run) -> None:
    run("add-event", "Rent", "--for", "2026-12-31", "--every", "month")
    run("add-event", "Birthday", "--for", "2027-02-28", "--every", "year")
    listed = run("events", "--days", "90").splitlines()
    on = [listed[n - 1] for n, line in enumerate(listed) if "Rent" in line]
    assert on == ["Thursday 31 December 2026", "Sunday 31 January 2027", "Sunday 28 February 2027"]
    assert sum("| every year |" in line for line in listed) == 1


def test_activities_from_the_command(run: Run, data: sqlite3.Connection) -> None:
    dune = ("log-activity", "Dune", "--kind", "watched", "--at", "23:00", "--to", "01:30")
    said = run(*dune, "--day", "yesterday", "--place", "PVR")
    assert "Logged the activity “Dune”, watched on 22 December, 23:00 to 01:30" in said
    assert "“Walk”, 22 December." in run("log-activity", "Walk", "--day", "yesterday")
    # After midnight it is on the next date, though in the app still the evening before.
    game = ("log-activity", "Elden", "Ring", "--kind", "played", "--day", "yesterday")
    assert "played on 23 December, 00:20 to 01:00" in run(*game, "--at", "00:20", "--to", "01:00")
    assert "| 2 h 30 min | at PVR | by" in run("activities", "--kind", "watched")
    assert run("activities").splitlines()[-1] == "3 in 14 days, 3 h 10 min"
    found = run("activities", "--find", "elden").splitlines()
    assert found[0].endswith("| 2026-12-23")
    assert found[1] == "1 with elden in them, 40 min"
    day = run("summary", "yesterday")
    assert "\nActivities, 2 h 30 min\n- no hours | Walk | by" in day
    just_now = run("log-activity", "Gym", "--kind", "trained", "--minutes", "70")
    assert "trained on 23 December, 16:50 to 18:00" in just_now


def test_a_task_is_planned_from_the_command(run: Run, data: sqlite3.Connection) -> None:
    said = run("add-task", "Problem set 3", "--for", "today", "--at", "17:00", "--to", "18:30")
    assert "for 23 December, 17:00 to 18:30. To take it back" in said
    task = rows(data, "select id from task")[0]["id"]
    assert "| 17:00-18:30 | by" in run("today")
    assert "| due 2026-12-23 17:00-18:30 | by" in run("tasks")
    run("edit-task", task, "--at", "19:15")  # as long as before
    assert "19:15-20:45" in run("task", task)
    run("edit-task", task, "--to", "20:00", "--every", "weekdays")
    assert "| every Mon, Tue, Wed, Thu, Fri 19:15-20:00 |" in run("tasks")
    assert "Took the hours off the task" in run("edit-task", task, "--at", "never")
    assert "Say when it starts too" in run("edit-task", task, "--to", "20:00", fails=True)


def test_a_habit_on_set_days(run: Run, data: sqlite3.Connection) -> None:
    said = run("add-habit", "Gym", "--on", "mon,wed,fri")
    assert said.startswith("Added the habit “Gym”, on Mon, Wed, Fri.")
    assert re.search(r"\[ \] Gym \| 0 of 3 this week \| every Mon, Wed, Fri \|", run("today"))
    gym = rows(data, "select id from habit")[0]["id"]
    assert run("edit-habit", gym, "--on", "sat").startswith(
        "Planned the habit “Gym” every Saturday"
    )
    taken = run("edit-habit", gym, "--per-week", "1")
    assert taken.startswith("Took the set days off the habit “Gym”.")
    assert rows(data, "select per_week, repeat_days from habit") == [
        {"per_week": 1, "repeat_days": None}
    ]
    assert run("undo", taken.split()[-1]).startswith("Taken back")
    assert "| 0 of 1 this week | every Sat |" in run("today")
    run("add-task", "Read", "--every", "day")
    read = id_of(run("tasks"), "Read")
    follows = run("add-habit", "Books", "--on", "mon", "--follows", read, fails=True)
    assert "has the days of that task" in follows


def test_an_activity_ticks_a_habit_from_the_command(run: Run, data: sqlite3.Connection) -> None:
    run("add-habit", "Gym", "--per-week", "4")
    run("add-habit", "Moving", "--per-week", "7")
    [gym, moving] = [row["id"] for row in rows(data, "select id from habit order by position")]
    ticks = lambda: rows(data, "select habit_id, day from habit_tick order by day")  # noqa: E731
    assert "for the habit “Gym”. To take it back" in run(
        "log-activity", "gym", "--day", "yesterday"
    )
    assert ticks() == [{"habit_id": gym, "day": "2026-12-22"}]
    assert "| for the habit Gym |" in run("activities")
    assert "habit" not in run("log-activity", "Gym", "--habit", "nothing")
    run("log-activity", "Walk", "--day", "yesterday", "--habit", moving)
    assert "for the habit “Moving”" in run("log-activity", "Walk")  # as last time
    [walk, _] = [r["id"] for r in rows(data, "select id from activity where title = 'Walk'")]
    run("edit-activity", walk, "--habit", "nothing")
    assert {"habit_id": moving, "day": "2026-12-22"} not in ticks()


def test_an_activity_is_changed_from_the_command(run: Run, data: sqlite3.Connection) -> None:
    game = ("log-activity", "Elden", "Ring", "--kind", "played", "--day", "yesterday")
    run(*game, "--at", "00:20", "--to", "01:00")
    [game_id] = [row["id"] for row in rows(data, "select id from activity")]
    line = lambda: run("activities").splitlines()[0]  # noqa: E731
    run("edit-activity", game_id, "--minutes", "90")  # it began when it did
    assert "00:20-01:50 | Elden Ring" in line()
    run("edit-activity", game_id, "--at", "00:40")
    assert "00:40-02:10 | Elden Ring" in line()
    assert line().endswith("| 2026-12-23")
    run("edit-activity", game_id, "--day", "2026-12-20", "--title", "Hades")
    assert "00:40-02:10 | Hades" in line()
    assert line().endswith("| 2026-12-20")
    assert "Deleted the activity" in run("delete", game_id)


@pytest.mark.parametrize(
    ("said", "answer"),
    [
        (("--at", "16:00"), "Say how long it was too"),
        (("--to", "17:00"), "Say when it started too"),
        (("--minutes", "90", "--day", "yesterday"), "Say when it started too"),
        (("--at", "10:00", "--to", "11:00", "--minutes", "60"), "not both"),
        (("--at", "23:00", "--to", "23:30"), "That is in the future"),
    ],
)
def test_an_activity_needs_its_hours_whole(run: Run, said: tuple[str, ...], answer: str) -> None:
    assert answer in run("log-activity", "Dune", *said, fails=True)
