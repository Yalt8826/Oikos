"""Copies of the database: one every night, and putting one back.

The running server makes them itself, so there is nothing else to install or to forget. Each copy is
one complete file that opens on its own.
"""

import asyncio
import logging
import sqlite3
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path

from .config import Settings
from .days import day_of
from .db import connect, forget_old_changes, migrate

KEEP_NIGHTS = 30
LOOK_EVERY = 600  # seconds
log = logging.getLogger("uvicorn.error")


async def every_night(settings: Settings) -> None:
    """Runs as long as the server does. A server that was off at 04:00 catches up when it starts."""
    while True:
        try:
            await asyncio.to_thread(nightly, settings, datetime.now(UTC))
        except (OSError, sqlite3.Error, ValueError):
            log.exception("The nightly backup failed. It is tried again in ten minutes.")
        await asyncio.sleep(LOOK_EVERY)


def nightly(settings: Settings, now: datetime) -> Path | None:
    """The first call of a day makes its copy; the others do nothing."""
    target = settings.backup_dir / f"night-{day_of(now, settings.zone, {})}.db"
    if target.exists():
        return None
    back_up(settings, target)
    with closing(connect(settings.database)) as db:
        forget_old_changes(db, now)
    for old in sorted(settings.backup_dir.glob("night-*.db"), reverse=True)[KEEP_NIGHTS:]:
        old.unlink()
    log.info("Backed up to %s", target.name)
    return target


def back_up(settings: Settings, target: Path) -> None:
    """Safe while the server is writing. The file gets its name only once it is known to be good."""
    target.parent.mkdir(mode=0o700, exist_ok=True)
    unfinished = target.with_suffix(".part")
    unfinished.unlink(missing_ok=True)
    unfinished.touch(mode=0o600)
    with (
        closing(connect(settings.database)) as source,
        closing(sqlite3.connect(unfinished)) as copy,
    ):
        source.backup(copy)
        copy.execute("pragma journal_mode = delete")  # one file, nothing beside it
    check(unfinished)
    unfinished.replace(target)


def check(file: Path) -> None:
    """Raises ValueError unless this is an undamaged OIKOS database."""
    if not file.is_file():
        raise ValueError(f"There is no file {file}.")
    try:
        with closing(sqlite3.connect(f"{file.resolve().as_uri()}?immutable=1", uri=True)) as db:
            answer = db.execute("pragma integrity_check").fetchone()[0]
            db.execute("select count(*) from task")
    except sqlite3.Error as error:
        raise ValueError(f"{file.name} is not an OIKOS database ({error}).") from error
    if answer != "ok":
        raise ValueError(f"{file.name} is damaged: {answer}")


def restore(settings: Settings, file: Path, now: datetime) -> Path:
    """Replaces everything with what is in the file. The server can stay on.

    Returns a copy of what was there before, so that this can be taken back too.
    """
    check(file)
    replaced = settings.backup_dir / f"replaced-{now.astimezone(settings.zone):%Y%m%d-%H%M%S}.db"
    back_up(settings, replaced)
    with (
        closing(sqlite3.connect(f"{file.resolve().as_uri()}?immutable=1", uri=True)) as source,
        closing(connect(settings.database)) as live,
    ):
        source.backup(live)
        migrate(live)  # the copy may be older than the program
    return replaced
