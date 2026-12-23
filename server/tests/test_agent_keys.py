import sqlite3
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from helpers import add_task, state

from oikos import agent_keys
from oikos.__main__ import main
from oikos.config import Settings
from oikos.db import rows

NOW = datetime(2026, 12, 23, 12, 30, tzinfo=UTC)


def as_agent(key: str) -> dict[str, dict[str, str]]:
    return {"headers": {"authorization": f"Bearer {key}"}}


def test_a_key_says_who_wrote_something(
    http: TestClient, db: sqlite3.Connection, signed_in: None
) -> None:
    key = agent_keys.add_key(db, "noesis", NOW)
    assert http.get("/api/auth/me", **as_agent(key)).json() == {"actor": "agent:noesis"}
    task = {"id": "task-eggs", "subject": "Buy eggs", "due": "2026-12-24"}
    assert http.post("/api/tasks", json=task, **as_agent(key)).status_code == 200
    add_task(http)
    assert [t["actor"] for t in state(http)["tasks"]] == ["agent:noesis", "human"]
    # and it cannot call itself someone else
    named = http.post("/api/tasks", json=task | {"actor": "human"}, **as_agent(key))
    assert named.status_code == 422


def test_a_revoked_or_made_up_key_is_refused(http: TestClient, db: sqlite3.Connection) -> None:
    key = agent_keys.add_key(db, "noesis", NOW)
    agent_keys.revoke_key(db, "noesis", NOW)
    for wrong in (key, "oikos_made-up", "oikos_"):
        response = http.get("/api/state", **as_agent(wrong))
        assert response.status_code == 401
        assert "agent key" in response.json()["detail"]
    with pytest.raises(ValueError, match="no key"):
        agent_keys.revoke_key(db, "noesis", NOW)


def test_a_new_key_replaces_only_that_agents_old_one(
    http: TestClient, db: sqlite3.Connection
) -> None:
    old = agent_keys.add_key(db, "noesis", NOW)
    other = agent_keys.add_key(db, "hygeia", NOW)
    new = agent_keys.add_key(db, "noesis", NOW)
    answers = [http.get("/api/state", **as_agent(key)).status_code for key in (old, other, new)]
    assert answers == [401, 200, 200]


def test_the_key_itself_is_not_stored(db: sqlite3.Connection) -> None:
    key = agent_keys.add_key(db, "noesis", NOW)
    assert key not in "\n".join(db.iterdump())


def test_when_a_key_was_last_used_is_kept_to_the_hour(db: sqlite3.Connection) -> None:
    key = agent_keys.add_key(db, "noesis", NOW)
    for minutes in (0, 30, 61):
        agent_keys.agent_with(db, key, NOW + timedelta(minutes=minutes))
    assert agent_keys.keys(db)[0]["last_used_at"] == "2026-12-23T13:31:00Z"


def test_an_agent_cannot_reach_the_login_or_the_keys(
    http: TestClient, db: sqlite3.Connection, signed_in: None
) -> None:
    key = agent_keys.add_key(db, "noesis", NOW)
    http.post("/api/auth/logout", **as_agent(key))
    assert len(rows(db, "select * from login")) == 1
    for path in ("/api/keys", "/api/agent-keys", "/api/auth/keys", "/api/auth/password"):
        assert http.get(path, **as_agent(key)).status_code == 404


def test_the_commands(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("OIKOS_DATA_DIR", str(settings.data_dir))
    assert main(["keys"]) == 0
    assert "No agent has a key." in capsys.readouterr().out
    assert main(["add-key", "noesis"]) == 0
    shown = capsys.readouterr()
    assert shown.out.startswith("oikos_")
    assert shown.out.count("\n") == 1
    assert "noesis" in shown.err
    assert main(["revoke-key", "noesis"]) == 0
    assert main(["revoke-key", "noesis"]) == 1
    assert main(["add-key", "No Esis"]) == 1
    capsys.readouterr()
    assert main(["keys"]) == 0
    assert "revoked" in capsys.readouterr().out
