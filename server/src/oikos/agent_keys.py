"""One key per agent. A key says who is asking, and opens the data but not the login or the keys:
those are only changed by a command on the server."""

import re
import secrets
import sqlite3
from datetime import datetime, timedelta

from .auth import hash_token
from .db import Row, rows, timestamp

# Tells a key from a phone's token, and makes one easy to recognise if it ever ends up somewhere.
PREFIX = "oikos_"
NAME = re.compile(r"[a-z][a-z0-9-]{1,30}")


def add_key(db: sqlite3.Connection, name: str, now: datetime) -> str:
    """A new key, shown this once. The agent's old one stops working."""
    if not NAME.fullmatch(name):
        raise ValueError("A name is small letters, digits and dashes, like noesis.")
    key = PREFIX + secrets.token_urlsafe(32)
    stamp = timestamp(now)
    db.execute("begin immediate")
    try:
        _revoke(db, name, stamp)
        db.execute(
            "insert into agent_key (name, key_hash, created_at) values (?, ?, ?)",
            (name, hash_token(key), stamp),
        )
    except BaseException:
        db.execute("rollback")
        raise
    db.execute("commit")
    return key


def revoke_key(db: sqlite3.Connection, name: str, now: datetime) -> None:
    if not _revoke(db, name, timestamp(now)):
        raise ValueError(f"{name} has no key in use.")


def keys(db: sqlite3.Connection) -> list[Row]:
    return rows(
        db, "select name, created_at, last_used_at, revoked_at from agent_key order by name, id"
    )


def agent_with(db: sqlite3.Connection, key: str, now: datetime) -> str | None:
    """The agent this key belongs to, or None if it is wrong or was revoked."""
    row = db.execute(
        "select id, name, last_used_at from agent_key where key_hash = ? and revoked_at is null",
        (hash_token(key),),
    ).fetchone()
    if row is None:
        return None
    hour_ago = timestamp(now - timedelta(hours=1))
    if (row["last_used_at"] or "") < hour_ago:  # not a write on every request
        db.execute(
            "update agent_key set last_used_at = ? where id = ?", (timestamp(now), row["id"])
        )
    return row["name"]


def _revoke(db: sqlite3.Connection, name: str, stamp: str) -> int:
    return db.execute(
        "update agent_key set revoked_at = ? where name = ? and revoked_at is null", (stamp, name)
    ).rowcount
