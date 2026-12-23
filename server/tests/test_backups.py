import sqlite3
import stat
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from oikos import backups
from oikos.__main__ import main
from oikos.app import create_app
from oikos.config import Settings
from oikos.db import connect, migrate, write

NIGHT = datetime(2026, 12, 23, 22, 40, tzinfo=UTC)  # 04:10 on 24 December in India


@pytest.fixture
def home(settings: Settings) -> Settings:
    """A database without a running server, so that no other backup gets in the way."""
    settings.prepare()
    db = connect(settings.database)
    migrate(db)
    db.close()
    return settings


def add_task(settings: Settings, name: str) -> None:
    db = connect(settings.database)
    with write(db, "human") as w:
        task = {"id": name, "subject": name, "due": "2026-12-23", "repeat_days": None}
        w.insert("task", task)
    db.close()


def tasks(file: Path) -> list[str]:
    db = sqlite3.connect(file)
    found = [row[0] for row in db.execute("select id from task order by id")]
    db.close()
    return found


def test_one_copy_a_day_private_and_complete_in_one_file(home: Settings) -> None:
    add_task(home, "buy-eggs")
    made = backups.nightly(home, NIGHT)
    assert made is not None
    assert made.name == "night-2026-12-24.db"
    assert stat.S_IMODE(made.stat().st_mode) == 0o600
    assert backups.nightly(home, NIGHT + timedelta(hours=20)) is None
    assert backups.nightly(home, NIGHT + timedelta(hours=25)) is not None
    assert tasks(made) == ["buy-eggs"]
    names = sorted(file.name for file in home.backup_dir.iterdir())
    assert names == ["night-2026-12-24.db", "night-2026-12-25.db"]


def test_old_nights_go_and_other_copies_stay(home: Settings) -> None:
    home.backup_dir.mkdir()
    by_hand = home.backup_dir / "by-hand-20260101-120000.db"
    by_hand.touch()
    for ago in range(1, 40):
        (home.backup_dir / f"night-{NIGHT.date() - timedelta(days=ago)}.db").touch()
    backups.nightly(home, NIGHT)
    nights = sorted(home.backup_dir.glob("night-*.db"))
    assert len(nights) == backups.KEEP_NIGHTS
    assert nights[-1].name == "night-2026-12-24.db"
    assert by_hand.exists()


def test_changes_older_than_the_history_are_forgotten(home: Settings) -> None:
    add_task(home, "buy-eggs")
    count = "select count(*) from change"
    db = connect(home.database)
    backups.nightly(home, datetime.now(UTC))
    assert db.execute(count).fetchone()[0] == 1
    backups.nightly(home, datetime.now(UTC) + timedelta(days=91))
    assert db.execute(count).fetchone()[0] == 0
    db.close()


def test_a_copy_is_put_back_while_the_server_runs(settings: Settings) -> None:
    with TestClient(create_app(settings), base_url="https://testserver") as http:
        add_task(settings, "buy-eggs")
        copy = settings.backup_dir / "by-hand.db"
        backups.back_up(settings, copy)
        add_task(settings, "a-mistake")

        replaced = backups.restore(settings, copy, NIGHT)

        assert tasks(settings.database) == ["buy-eggs"]
        assert tasks(replaced) == ["a-mistake", "buy-eggs"]
        assert http.get("/api/health").json()["ok"] is True
        add_task(settings, "life-goes-on")
        assert tasks(settings.database) == ["buy-eggs", "life-goes-on"]


def test_a_damaged_or_foreign_file_is_refused_and_nothing_changes(
    home: Settings, tmp_path: Path
) -> None:
    add_task(home, "buy-eggs")
    copy = tmp_path / "copy.db"
    backups.back_up(home, copy)
    damaged = bytearray(copy.read_bytes())
    damaged[4096 : len(damaged)] = b"\x07" * (len(damaged) - 4096)
    (tmp_path / "damaged.db").write_bytes(damaged)
    (tmp_path / "letter.db").write_text("Dear diary")
    sqlite3.connect(tmp_path / "other.db").close()

    for name in ("damaged.db", "letter.db", "other.db", "missing.db"):
        with pytest.raises(ValueError, match=name):
            backups.restore(home, tmp_path / name, NIGHT)
    assert tasks(home.database) == ["buy-eggs"]


def test_the_command_restores_only_after_yes(
    home: Settings, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("OIKOS_DATA_DIR", str(home.data_dir))
    assert main(["backup"]) == 0
    copy = next(home.backup_dir.glob("by-hand-*.db"))
    add_task(home, "a-mistake")

    monkeypatch.setattr("builtins.input", lambda _: "no")
    assert main(["restore", str(copy)]) == 1
    assert tasks(home.database) == ["a-mistake"]

    monkeypatch.setattr("builtins.input", lambda _: "yes")
    assert main(["restore", str(copy)]) == 0
    assert tasks(home.database) == []
    assert "What was there before is in" in capsys.readouterr().out
