import sqlite3
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from helpers import set_clock

from oikos import auth
from oikos.app import create_app
from oikos.config import Settings
from oikos.db import connect


@pytest.fixture
def client_dir(tmp_path: Path) -> Path:
    """A stand-in for the built client, with a file beside it that must stay private."""
    (tmp_path / "secret.txt").write_text("private")
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<title>OIKOS</title>")
    (dist / "assets" / "app-1a2b.js").write_text("let x")
    (dist / "manifest.webmanifest").write_text("{}")
    return dist


@pytest.fixture
def settings(client_dir: Path, tmp_path: Path) -> Settings:
    return Settings(client_dir=client_dir, data_dir=tmp_path / "data", version="v0.0-test")


@pytest.fixture
def http(settings: Settings) -> Iterator[TestClient]:
    """Nobody signed in, no user made yet."""
    with TestClient(create_app(settings), base_url="https://testserver") as client:
        yield client


@pytest.fixture
def db(settings: Settings, http: TestClient) -> Iterator[sqlite3.Connection]:
    """The database of the server that http talks to."""
    connection = connect(settings.database)
    yield connection
    connection.close()


@pytest.fixture
def signed_in(http: TestClient, db: sqlite3.Connection, monkeypatch: pytest.MonkeyPatch) -> None:
    """The one user, signed in, at 18:00 on a Wednesday in India."""
    monkeypatch.setitem(auth.SCRYPT, "n", 2)
    auth.set_password(db, "Yashas", "olive press at noon")
    http.post("/api/auth/login", json={"name": "Yashas", "password": "olive press at noon"})
    set_clock(http, 2026, 12, 23, 18, 0)
