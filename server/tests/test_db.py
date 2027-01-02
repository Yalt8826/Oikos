import sqlite3
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from oikos import db as database
from oikos.db import UndoRefused, forget_old_changes, migrate, rows, write

NOW = datetime(2026, 12, 23, 9, 30, tzinfo=UTC)
TASK = {"id": "t1", "subject": "Read 30 pages", "due": "2026-12-23", "repeat_days": None}


@pytest.fixture
def db(tmp_path: Path) -> Iterator[sqlite3.Connection]:
    connection = database.connect(tmp_path / "oikos.db")
    migrate(connection)
    yield connection
    connection.close()


def add_task(db: sqlite3.Connection, actor: str = "human") -> str:
    with write(db, actor, NOW) as w:
        w.insert("task", TASK)
        return w.action


def subject(db: sqlite3.Connection) -> str:
    return db.execute("select subject from task").fetchone()[0]


def test_migrating_twice_changes_nothing(db: sqlite3.Connection) -> None:
    add_task(db)
    number = db.execute("pragma user_version").fetchone()[0]
    assert migrate(db) == number >= 1
    assert subject(db) == "Read 30 pages"


def test_a_failed_migration_leaves_nothing_behind(tmp_path: Path, monkeypatch) -> None:
    folder = tmp_path / "oikos" / "migrations"
    folder.mkdir(parents=True)
    (folder / "0001_good.sql").write_text("create table a (x);")
    (folder / "0002_bad.sql").write_text("create table b (x); create table a (x);")
    monkeypatch.setattr(database.resources, "files", lambda name: tmp_path / name)
    db = database.connect(tmp_path / "x.db")
    with pytest.raises(sqlite3.OperationalError):
        migrate(db)
    assert [r["name"] for r in rows(db, "select name from sqlite_master")] == ["a"]
    assert db.execute("pragma user_version").fetchone()[0] == 1
    db.close()


def test_a_pomodoro_from_before_is_known_by_its_rounds(tmp_path: Path, monkeypatch) -> None:
    real = Path(database.__file__).parent / "migrations"
    folder = tmp_path / "oikos" / "migrations"
    folder.mkdir(parents=True)
    newest = "0020_session_kind.sql"
    for file in real.glob("*.sql"):
        if file.name < newest:
            (folder / file.name).write_text(file.read_text())
    monkeypatch.setattr(database.resources, "files", lambda name: tmp_path / name)
    db = database.connect(tmp_path / "x.db")
    migrate(db)
    add_task(db)
    at = {"task_id": TASK["id"], "day": "2026-12-23", "started_at": "2026-12-23T11:10:00Z"}
    with write(db, "human", NOW) as w:
        for row_id, first in (("normal", None), ("one", None), ("two", "one")):
            w.insert("session", {"id": row_id, "first_id": first, "note": "", **at})
    (folder / newest).write_text((real / newest).read_text())
    migrate(db)
    kinds = {row["id"]: row["kind"] for row in rows(db, "select id, kind from session")}
    assert kinds == {"normal": None, "one": "pomodoro", "two": "pomodoro"}
    db.close()


def test_sending_a_new_row_twice_saves_it_once(db: sqlite3.Connection) -> None:
    add_task(db)
    with write(db, "agent:noesis", NOW) as w:
        again = w.insert("task", {**TASK, "subject": "Something else"})
    assert (again["subject"], again["actor"]) == ("Read 30 pages", "human")
    assert len(rows(db, "select * from change")) == 1


def test_a_failure_saves_nothing_from_that_request(db: sqlite3.Connection) -> None:
    with pytest.raises(sqlite3.IntegrityError), write(db, "human", NOW) as w:
        w.insert("task", TASK)
        w.insert("habit_tick", {"habit_id": "no such habit", "day": "2026-12-23"})
    assert rows(db, "select * from task") == rows(db, "select * from change") == []


def test_an_update_keeps_the_row_as_it_was(db: sqlite3.Connection) -> None:
    add_task(db)
    with write(db, "agent:noesis", NOW) as w:
        w.update("task", ("t1",), {"subject": "Read 50 pages"})
    change = rows(db, "select * from change where op = 'update'")[0]
    assert change["actor"] == "agent:noesis"
    assert '"subject": "Read 30 pages"' in change["before"]


def test_an_update_that_changes_nothing_is_not_history(db: sqlite3.Connection) -> None:
    add_task(db)
    with write(db, "human", NOW) as w:
        w.update("task", ("t1",), {"subject": "Read 30 pages"})
    assert len(rows(db, "select * from change")) == 1


def test_undoing_an_edit(db: sqlite3.Connection) -> None:
    add_task(db)
    with write(db, "agent:noesis", NOW) as w:
        w.update("task", ("t1",), {"subject": "Read 50 pages"})
    with write(db, "human", NOW) as undoing:
        undoing.undo(w.action)
    assert subject(db) == "Read 30 pages"
    with write(db, "human", NOW) as again:  # an undo can be undone as well
        again.undo(undoing.action)
    assert subject(db) == "Read 50 pages"


def test_undoing_a_delete_and_an_insert(db: sqlite3.Connection) -> None:
    added = add_task(db)
    with write(db, "agent:noesis", NOW) as w:
        w.remove("task", "t1")
    assert rows(db, "select deleted_at from task")[0]["deleted_at"]
    with write(db, "human", NOW) as undoing:
        undoing.undo(w.action)
    assert rows(db, "select deleted_at from task")[0]["deleted_at"] is None
    with write(db, "human", NOW) as w:  # it is as the first change left it, so that can go too
        w.undo(added)
    assert rows(db, "select deleted_at from task")[0]["deleted_at"]


def test_undoing_a_tick_and_an_untick(db: sqlite3.Connection) -> None:
    add_task(db)
    tick = {"task_id": "t1", "day": "2026-12-23"}
    with write(db, "human", NOW) as ticking:
        ticking.insert("task_done", tick)
    with write(db, "human", NOW) as unticking:
        unticking.remove("task_done", "t1", "2026-12-23")
    assert rows(db, "select * from task_done") == []
    with write(db, "human", NOW) as w:
        w.undo(unticking.action)
    assert rows(db, "select task_id, day from task_done") == [tick]


def test_undo_covers_everything_one_action_wrote(db: sqlite3.Connection) -> None:
    with write(db, "agent:noesis", NOW) as w:
        w.insert("task", TASK)
        w.insert("task", {**TASK, "id": "t2"})
    with write(db, "human", NOW) as undoing:
        undoing.undo(w.action)
    assert rows(db, "select id from task where deleted_at is null") == []


def test_undo_never_wipes_out_later_work(db: sqlite3.Connection) -> None:
    add_task(db)
    with write(db, "agent:noesis", NOW) as w:
        w.update("task", ("t1",), {"subject": "Read 50 pages"})
    with write(db, "human", NOW) as later:
        later.update("task", ("t1",), {"subject": "Read 10 pages"})
    with pytest.raises(UndoRefused, match="changed again"), write(db, "human", NOW) as undoing:
        undoing.undo(w.action)
    assert subject(db) == "Read 10 pages"


def test_undo_says_no_the_second_time_and_to_unknown_changes(db: sqlite3.Connection) -> None:
    action = add_task(db)
    with write(db, "human", NOW) as w:
        w.undo(action)
    with pytest.raises(UndoRefused, match="already"), write(db, "human", NOW) as w:
        w.undo(action)
    with pytest.raises(UndoRefused, match="too old"), write(db, "human", NOW) as w:
        w.undo("nothing")


def test_history_is_kept_90_days(db: sqlite3.Connection) -> None:
    add_task(db)
    assert forget_old_changes(db, NOW + timedelta(days=89)) == 0
    assert forget_old_changes(db, NOW + timedelta(days=91)) == 1
    assert subject(db) == "Read 30 pages"
