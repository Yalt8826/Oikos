"""The SQLite file: opening it, bringing it up to date, and writing with history."""

import json
import sqlite3
import uuid
from collections.abc import Iterator, Mapping
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta
from importlib import resources
from pathlib import Path
from typing import Any

HISTORY_DAYS = 90

# Primary keys, and at the same time the only tables a Writer may touch.
KEYS: dict[str, tuple[str, ...]] = {
    "task": ("id",),
    "task_done": ("task_id", "day"),
    "habit": ("id",),
    "habit_tick": ("habit_id", "day"),
    "subtask": ("id",),
    "session": ("id",),
    "task_note": ("id",),
    "quote": ("id",),
    "note": ("id",),
    "meal": ("id",),
    "planned_meal": ("id",),
    "day_end": ("day",),
    "event": ("id",),
    "activity": ("id",),
}

Row = dict[str, Any]


class UndoRefused(Exception):
    """The message says why, in words for the user."""


def connect(path: Path) -> sqlite3.Connection:
    # Autocommit: every transaction is opened by hand, in write().
    db = sqlite3.connect(path, isolation_level=None, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.execute("pragma foreign_keys = on")
    db.execute("pragma busy_timeout = 5000")
    db.execute("pragma journal_mode = wal")
    db.execute("pragma synchronous = normal")
    return db


def migrate(db: sqlite3.Connection) -> int:
    """Runs the numbered files not run yet, each one completely or not at all."""
    folder = resources.files("oikos") / "migrations"
    files = sorted((f for f in folder.iterdir() if f.name.endswith(".sql")), key=lambda f: f.name)
    done = db.execute("pragma user_version").fetchone()[0]
    for file in files:
        number = int(file.name.split("_")[0])
        if number <= done:
            continue
        script = file.read_text(encoding="utf-8")
        try:
            db.executescript(
                f"begin immediate;\n{script}\npragma user_version = {number};\ncommit;"
            )
        except sqlite3.Error:
            if db.in_transaction:
                db.execute("rollback")
            raise
        done = number
    return done


def timestamp(at: datetime) -> str:
    return at.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def rows(db: sqlite3.Connection, sql: str, values: Mapping[str, Any] | tuple = ()) -> list[Row]:
    return [dict(row) for row in db.execute(sql, values)]


def row_at(db: sqlite3.Connection, table: str, *key: str) -> Row | None:
    found = db.execute(f"select * from {table} where {_where(table)}", key).fetchone()  # noqa: S608
    return dict(found) if found else None


class Writer:
    """Writes rows and records what they were before. Made by write(), one per request."""

    def __init__(self, db: sqlite3.Connection, actor: str, now: datetime) -> None:
        self.db = db
        self.actor = actor
        self.now = timestamp(now)
        self.action = uuid.uuid4().hex

    def get(self, table: str, *key: str) -> Row | None:
        return row_at(self.db, table, *key)

    def insert(self, table: str, values: Row) -> Row:
        """Adds the row, or returns the one already there: sending it twice saves it once."""
        key = _key(table, values)
        existing = self.get(table, *key)
        if existing:
            return existing
        row = {**values, "actor": self.actor, "created_at": self.now}
        self._put(table, row)
        self._record(table, key, "insert", None)
        return self._must_get(table, key)

    def update(self, table: str, key: tuple[str, ...], values: Row) -> Row:
        before = self._must_get(table, key)
        if all(before[name] == value for name, value in values.items()):
            return before
        self._set(table, key, values)
        self._record(table, key, "update", before)
        return self._must_get(table, key)

    def remove(self, table: str, *key: str) -> None:
        """Hides a row that can be brought back, and deletes a tick. Doing it twice is fine."""
        before = self.get(table, *key)
        if before is None or before.get("deleted_at"):
            return
        if "deleted_at" in before:
            self._set(table, key, {"deleted_at": self.now})
        else:
            self.db.execute(f"delete from {table} where {_where(table)}", key)  # noqa: S608
        self._record(table, key, "delete", before)

    def undo(self, action: str) -> None:
        """Puts back every row the action wrote, unless one of them is no longer as it left it.
        Something changed and changed back is, so changes can be undone one after the other."""
        changes = rows(self.db, "select * from change where action = ? order by id desc", (action,))
        if not changes:
            raise UndoRefused("That change is too old to undo.")
        if changes[0]["undone_by"]:
            raise UndoRefused("That was already undone.")
        for change in changes:
            later = self.db.execute(
                """select before from change where tbl = ? and key = ? and id > ? and action <> ?
                   order by id limit 1""",
                (change["tbl"], change["key"], change["id"], action),
            ).fetchone()
            if later is None:
                continue
            left = json.loads(later["before"]) if later["before"] else None
            now = self.get(change["tbl"], *json.loads(change["key"]))
            if left and now:  # a column added since was empty then
                left = dict.fromkeys(now) | left
            if left != now:
                raise UndoRefused("It has been changed again since, so it was left as it is.")
        for change in changes:
            table, key = change["tbl"], tuple(json.loads(change["key"]))
            if change["op"] == "insert":
                self.remove(table, *key)
                continue
            before = json.loads(change["before"])
            now = self.get(table, *key)
            if now is None:
                self._put(table, before)
                self._record(table, key, "insert", None)
            else:
                self._set(table, key, before)
                self._record(table, key, "update", now)
        self.db.execute("update change set undone_by = ? where action = ?", (self.action, action))

    def _must_get(self, table: str, key: tuple[str, ...]) -> Row:
        row = self.get(table, *key)
        if row is None:
            raise LookupError(f"No {table} {key}")
        return row

    def _put(self, table: str, row: Row) -> None:
        names = ", ".join(row)
        marks = ", ".join(f":{name}" for name in row)
        self.db.execute(f"insert into {table} ({names}) values ({marks})", row)  # noqa: S608

    def _set(self, table: str, key: tuple[str, ...], values: Row) -> None:
        pairs = ", ".join(f"{name} = ?" for name in values)
        self.db.execute(
            f"update {table} set {pairs} where {_where(table)}",  # noqa: S608
            (*values.values(), *key),
        )

    def _record(self, table: str, key: tuple[str, ...], op: str, before: Row | None) -> None:
        self.db.execute(
            "insert into change (action, at, actor, tbl, key, op, before) values (?,?,?,?,?,?,?)",
            (
                self.action,
                self.now,
                self.actor,
                table,
                json.dumps(key),
                op,
                json.dumps(before, ensure_ascii=False) if before else None,
            ),
        )


@contextmanager
def write(db: sqlite3.Connection, actor: str, now: datetime | None = None) -> Iterator[Writer]:
    """One transaction: everything inside is saved together, or nothing is."""
    db.execute("begin immediate")
    try:
        yield Writer(db, actor, now or datetime.now(UTC))
    except BaseException:
        db.execute("rollback")
        raise
    db.execute("commit")


def forget_old_changes(db: sqlite3.Connection, now: datetime | None = None) -> int:
    limit = timestamp((now or datetime.now(UTC)) - timedelta(days=HISTORY_DAYS))
    return db.execute("delete from change where at < ?", (limit,)).rowcount


def _where(table: str) -> str:
    return " and ".join(f"{name} = ?" for name in KEYS[table])


def _key(table: str, values: Row) -> tuple[str, ...]:
    return tuple(values[name] for name in KEYS[table])
