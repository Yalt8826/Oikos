"""The switch-over that runs on olympus during a deploy (deploy/activate.py)."""

import importlib.util
import os
import sqlite3
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "deploy" / "activate.py"
spec = importlib.util.spec_from_file_location("activate", SCRIPT)
assert spec and spec.loader
activate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(activate)


class Server:
    """Stands in for olympus: whatever `current` points at runs, unless it is broken."""

    def __init__(self, home: Path) -> None:
        self.home = home
        self.running: str | None = None
        self.broken: set[str] = set()
        self.clock = 1_000_000

    def upload(self, version: str) -> None:
        release = self.home / "releases" / version
        release.mkdir(parents=True)
        mark = release / "release.env"
        mark.write_text(f"OIKOS_VERSION={version}\n")
        self.clock += 60
        os.utime(mark, (self.clock, self.clock))

    def restart(self, release: Path) -> None:
        self.running = activate.live_version(self.home)

    def healthy(self, version: str) -> bool:
        return self.running == version and version not in self.broken

    def deploy(self, version: str) -> None:
        activate.activate(self.home, version, lambda release: None, self.restart, self.healthy)


@pytest.fixture
def olympus(tmp_path: Path) -> Server:
    (tmp_path / "data").mkdir()
    return Server(tmp_path)


def test_a_healthy_version_goes_live(olympus: Server) -> None:
    for version in ("v1", "v2"):
        olympus.upload(version)
        olympus.deploy(version)
        assert olympus.running == version


def test_an_unhealthy_version_is_replaced_by_the_one_before(olympus: Server) -> None:
    olympus.upload("v1")
    olympus.deploy("v1")
    olympus.upload("v2")
    olympus.broken.add("v2")
    with pytest.raises(activate.Failed, match="Went back to v1, which is running"):
        olympus.deploy("v2")
    assert olympus.running == "v1"


def test_a_version_that_cannot_start_is_replaced_too(olympus: Server) -> None:
    olympus.upload("v1")
    olympus.deploy("v1")
    olympus.upload("v2")

    def restart(release: Path) -> None:
        if release.name == "v2":
            raise OSError("no such unit")
        olympus.restart(release)

    with pytest.raises(activate.Failed, match="Went back to v1"):
        activate.activate(olympus.home, "v2", lambda release: None, restart, olympus.healthy)
    assert olympus.running == "v1"


def test_it_says_so_when_the_old_version_is_down_as_well(olympus: Server) -> None:
    olympus.upload("v1")
    olympus.deploy("v1")
    olympus.upload("v2")
    olympus.broken |= {"v1", "v2"}
    with pytest.raises(activate.Failed, match="NOT answering either"):
        olympus.deploy("v2")


def test_a_failed_first_deploy_has_nothing_to_go_back_to(olympus: Server) -> None:
    olympus.upload("v1")
    olympus.broken.add("v1")
    with pytest.raises(activate.Failed, match="no other version"):
        olympus.deploy("v1")


def test_a_half_finished_upload_changes_nothing(olympus: Server) -> None:
    olympus.upload("v1")
    olympus.deploy("v1")
    (olympus.home / "releases" / "v2").mkdir()
    with pytest.raises(activate.Failed, match="Nothing was changed"):
        olympus.deploy("v2")
    assert activate.live_version(olympus.home) == "v1"


def test_the_database_is_copied_before_the_switch(olympus: Server) -> None:
    database = sqlite3.connect(olympus.home / "data" / "oikos.db")
    database.execute("pragma journal_mode=wal")
    database.execute("create table task (subject text)")
    database.execute("insert into task values ('Read 30 pages')")
    database.commit()  # still open, so the row is only in the WAL file
    olympus.upload("v1")
    olympus.deploy("v1")
    [backup] = (olympus.home / "backups").glob("before-v1-*.db")
    assert backup.stat().st_mode & 0o777 == 0o600
    copy = sqlite3.connect(backup)
    assert copy.execute("select subject from task").fetchall() == [("Read 30 pages",)]
    copy.close()
    database.close()


def test_old_releases_go_but_the_live_and_previous_ones_stay(olympus: Server) -> None:
    olympus.upload("v0")
    olympus.deploy("v0")
    os.utime(olympus.home / "releases" / "v0" / "release.env", (1, 1))
    for n in range(1, 8):
        olympus.upload(f"v{n}")
    olympus.deploy("v7")
    left = {path.name for path in (olympus.home / "releases").iterdir()}
    assert {"v7", "v0"} <= left
    assert "v1" not in left
    assert len(left) == activate.KEEP_RELEASES + 1


def test_going_back_to_an_older_version(olympus: Server) -> None:
    for version in ("v1", "v2"):
        olympus.upload(version)
        olympus.deploy(version)
    olympus.deploy("v1")
    assert olympus.running == "v1"
