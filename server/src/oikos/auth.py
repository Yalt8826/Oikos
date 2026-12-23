"""Who is asking: the one password, and the phones and browsers signed in with it."""

import hashlib
import hmac
import secrets
import sqlite3
from datetime import UTC, datetime, timedelta

from .db import timestamp

# About 60 ms and 32 MB a try.
SCRYPT = {"n": 2**15, "r": 8, "p": 1}
MIN_PASSWORD = 10
UNUSED_LOGIN_ENDS = timedelta(days=180)

TRIES_WINDOW = timedelta(minutes=15)
TRIES_PER_SOURCE = 5
TRIES_IN_ALL = 50


class TooManyTries(Exception):
    pass


def set_password(db: sqlite3.Connection, name: str, password: str) -> None:
    """Sets or replaces the login, and signs every phone and browser out."""
    name = name.strip()
    if not name:
        raise ValueError("The name is empty.")
    if len(password) < MIN_PASSWORD:
        raise ValueError(f"The password needs at least {MIN_PASSWORD} characters.")
    db.execute("begin immediate")
    db.execute(
        "insert or replace into user (id, name, password_hash, changed_at) values (1, ?, ?, ?)",
        (name, hash_password(password), timestamp(datetime.now(UTC))),
    )
    db.execute("delete from login")
    db.execute("commit")


def sign_in(
    db: sqlite3.Connection, name: str, password: str, *, source: str, device: str, now: datetime
) -> str | None:
    """A new token, or None if the name or password is wrong."""
    _count_try(db, source, now)
    user = db.execute("select name, password_hash from user").fetchone()
    # Always hash something, so the time taken does not give the name away.
    right = _matches(password, user["password_hash"] if user else _NOBODY)
    if not user or not right or name.strip().casefold() != user["name"].casefold():
        return None
    token = secrets.token_urlsafe(32)
    stamp = timestamp(now)
    db.execute(
        "insert into login (token_hash, device, created_at, last_used_at) values (?, ?, ?, ?)",
        (_hash_token(token), device[:80], stamp, stamp),
    )
    db.execute("delete from login_try where source = ?", (source,))
    return token


def is_signed_in(db: sqlite3.Connection, token: str, now: datetime) -> bool:
    key = _hash_token(token)
    row = db.execute("select last_used_at from login where token_hash = ?", (key,)).fetchone()
    if row is None:
        return False
    if row["last_used_at"] < timestamp(now - UNUSED_LOGIN_ENDS):
        db.execute("delete from login where token_hash = ?", (key,))
        return False
    if row["last_used_at"] < timestamp(now - timedelta(days=1)):  # not a write on every request
        db.execute("update login set last_used_at = ? where token_hash = ?", (timestamp(now), key))
    return True


def sign_out(db: sqlite3.Connection, token: str) -> None:
    db.execute("delete from login where token_hash = ?", (_hash_token(token),))


def _count_try(db: sqlite3.Connection, source: str, now: datetime) -> None:
    """Counts the try before checking it, so many at once cannot slip past the limit."""
    since = timestamp(now - TRIES_WINDOW)
    db.execute("begin immediate")
    try:
        db.execute("delete from login_try where at < ?", (since,))
        in_all, from_here = db.execute(
            "select count(*), coalesce(sum(source = ?), 0) from login_try", (source,)
        ).fetchone()
        if from_here >= TRIES_PER_SOURCE or in_all >= TRIES_IN_ALL:
            raise TooManyTries
        db.execute("insert into login_try (at, source) values (?, ?)", (timestamp(now), source))
    except BaseException:
        db.execute("rollback")
        raise
    db.execute("commit")


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}${_scrypt(password, salt).hex()}"


def _matches(password: str, stored: str) -> bool:
    salt, expected = stored.split("$")
    return hmac.compare_digest(_scrypt(password, bytes.fromhex(salt)).hex(), expected)


def _scrypt(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, maxmem=2**26, dklen=32, **SCRYPT)


def _hash_token(token: str) -> str:
    # The token is 256 random bits, so a fast hash is enough.
    return hashlib.sha256(token.encode()).hexdigest()


_NOBODY = f"{'00' * 16}${'00' * 32}"
