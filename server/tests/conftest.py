from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from oikos.app import create_app
from oikos.config import Settings


@pytest.fixture
def client_dir(tmp_path: Path) -> Path:
    """A stand-in for the built client, with a file beside it that must stay private."""
    (tmp_path / "secret.txt").write_text("private")
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / ".well-known").mkdir()
    (dist / "index.html").write_text("<title>OIKOS</title>")
    (dist / "assets" / "app-1a2b.js").write_text("let x")
    (dist / "manifest.webmanifest").write_text("{}")
    (dist / ".well-known" / "assetlinks.json").write_text("[]")
    return dist


@pytest.fixture
def http(client_dir: Path) -> TestClient:
    return TestClient(create_app(Settings(client_dir=client_dir, version="v0.0-test")))
