"""Runs on olympus: makes an uploaded release the live one, and goes back if it is not healthy.

    ~/oikos/releases/<version>/   one folder per deployed version
    ~/oikos/current               link to the live one
    ~/oikos/data/                 the database and uploads
    ~/oikos/backups/              copies of the database

Standard library only: it runs before the release's own packages are installed.
"""

import json
import os
import shutil
import sqlite3
import subprocess
import sys
import time
import urllib.request
from collections.abc import Callable
from datetime import datetime
from pathlib import Path

HEALTH = "http://127.0.0.1:8000/api/health"
UNIT = Path.home() / ".config/systemd/user/oikos.service"
KEEP_RELEASES = 5
KEEP_BACKUPS = 10


class Failed(Exception):
    """The new version is not live. The message says what is running now."""


def activate(
    home: Path,
    version: str,
    install: Callable[[Path], None],
    restart: Callable[[Path], None],
    healthy: Callable[[str], bool],
) -> None:
    release = home / "releases" / version
    if not (release / "release.env").is_file():
        raise Failed(f"{version} was not fully uploaded. Nothing was changed.")
    previous = live_version(home)

    install(release)
    back_up(home, version)
    switch(home, version)
    try:
        restart(release)
        if healthy(version):
            (release / "release.env").touch()  # newest first when pruning
            prune(home, keep={version, previous})
            return
        problem = f"{version} did not answer as healthy."
    except (OSError, subprocess.CalledProcessError) as error:
        problem = f"{version} could not be started ({error})."

    if previous is None or previous == version:
        raise Failed(f"{problem} There is no other version to go back to.")
    switch(home, previous)
    restart(home / "releases" / previous)
    if healthy(previous):
        raise Failed(f"{problem} Went back to {previous}, which is running.")
    raise Failed(f"{problem} Went back to {previous}, but that is NOT answering either.")


def live_version(home: Path) -> str | None:
    current = home / "current"
    return current.readlink().name if current.is_symlink() else None


def switch(home: Path, version: str) -> None:
    """Replaces the link in one move, so it never points at nothing."""
    new = home / "current.new"
    new.unlink(missing_ok=True)
    new.symlink_to(Path("releases") / version)
    new.replace(home / "current")


def back_up(home: Path, version: str) -> None:
    database = home / "data" / "oikos.db"
    if not database.is_file():
        return
    folder = home / "backups"
    folder.mkdir(mode=0o700, exist_ok=True)
    target = folder / f"before-{version}-{datetime.now():%Y%m%d-%H%M%S}.db"
    source, copy = sqlite3.connect(database), sqlite3.connect(target)
    try:
        source.backup(copy)
    finally:
        copy.close()
        source.close()
    target.chmod(0o600)
    for old in newest_first(folder.glob("before-*.db"))[KEEP_BACKUPS:]:
        old.unlink()


def prune(home: Path, keep: set[str | None]) -> None:
    marks = newest_first((home / "releases").glob("*/release.env"))
    for mark in marks[KEEP_RELEASES:]:
        if mark.parent.name not in keep:
            shutil.rmtree(mark.parent)


def newest_first(paths) -> list[Path]:
    return sorted(paths, key=lambda path: path.stat().st_mtime, reverse=True)


# --- the real steps on olympus ---


def install_packages(release: Path) -> None:
    home = release.parent.parent
    (home / "data").mkdir(mode=0o700, exist_ok=True)
    uv = shutil.which("uv") or str(Path.home() / ".local/bin/uv")
    environment = os.environ | {"UV_CACHE_DIR": str(home / "cache")}
    command = [uv, "sync", "--locked", "--no-dev", "--quiet"]
    subprocess.run(command, cwd=release / "server", env=environment, check=True)  # noqa: S603


def restart_service(release: Path) -> None:
    wanted = (release / "deploy" / "oikos.service").read_text()
    if not UNIT.is_file() or UNIT.read_text() != wanted:
        UNIT.write_text(wanted)
        systemctl("daemon-reload")
        systemctl("enable", "--quiet", "oikos")
    systemctl("restart", "oikos")


def systemctl(*arguments: str) -> None:
    subprocess.run(["systemctl", "--user", *arguments], check=True)  # noqa: S603, S607


def answers_as(version: str, seconds: float = 15) -> bool:
    """True once the running server says it is this version."""
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(HEALTH, timeout=2) as response:
                if json.load(response) == {"ok": True, "version": version}:
                    return True
        except (OSError, ValueError):
            pass
        time.sleep(0.3)
    return False


def main() -> int:
    version = sys.argv[1]
    home = Path(__file__).resolve().parents[3]
    try:
        activate(home, version, install_packages, restart_service, answers_as)
    except (Failed, subprocess.CalledProcessError) as error:
        print(error, file=sys.stderr)
        return 1
    print(f"{version} is live.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
