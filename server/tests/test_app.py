from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from oikos.app import create_app
from oikos.config import Settings


def test_health_names_the_running_version(http: TestClient) -> None:
    response = http.get("/api/health")
    assert response.json() == {"ok": True, "version": "v0.0-test"}
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("path", ["/", "/habits", "/tasks/12"])
def test_every_app_address_opens_the_app(http: TestClient, path: str) -> None:
    response = http.get(path)
    assert response.status_code == 200
    assert "<title>OIKOS</title>" in response.text
    assert response.headers["cache-control"] == "no-cache"


def test_hashed_files_are_cached_and_others_are_checked(http: TestClient) -> None:
    assert "immutable" in http.get("/assets/app-1a2b.js").headers["cache-control"]
    assert http.get("/manifest.webmanifest").headers["cache-control"] == "no-cache"


def test_android_link_file_is_served_as_json(http: TestClient) -> None:
    response = http.get("/.well-known/assetlinks.json")
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/json"


@pytest.mark.parametrize("path", ["/api/nothing", "/api/", "/assets/gone.js", "/openapi.json"])
def test_missing_things_are_404_and_never_the_page(http: TestClient, path: str) -> None:
    response = http.get(path)
    assert response.status_code == 404
    assert "<title>" not in response.text


def test_wrong_api_path_is_404_for_writes_too(http: TestClient) -> None:
    assert http.post("/api/nothing").status_code == 404


def test_head_requests_answer_like_get_without_the_body(http: TestClient) -> None:
    for path, status in {"/": 200, "/api/health": 200, "/api/nothing": 404}.items():
        response = http.head(path)
        assert (response.status_code, response.content) == (status, b""), path


@pytest.mark.parametrize(
    "path", ["/..%2fsecret.txt", "/%2e%2e/secret.txt", "/assets/..%2f..%2fsecret.txt"]
)
def test_files_outside_the_client_stay_private(http: TestClient, path: str) -> None:
    response = http.get(path)
    assert response.status_code == 404
    assert "private" not in response.text


def test_pages_cannot_be_framed_or_sniffed(http: TestClient) -> None:
    headers = http.get("/").headers
    assert "frame-ancestors 'none'" in headers["content-security-policy"]
    assert headers["x-content-type-options"] == "nosniff"


def test_plain_http_from_outside_is_sent_to_https(http: TestClient) -> None:
    response = http.get(
        "/habits?week=2", headers={"cf-visitor": '{"scheme":"http"}'}, follow_redirects=False
    )
    assert response.status_code == 308
    assert response.headers["location"] == "https://testserver/habits?week=2"


def test_https_and_local_requests_are_not_redirected(http: TestClient) -> None:
    secure = http.get("/", headers={"cf-visitor": '{"scheme":"https"}'}, follow_redirects=False)
    local = http.get("/api/health", follow_redirects=False)
    assert (secure.status_code, local.status_code) == (200, 200)
    assert "max-age" in secure.headers["strict-transport-security"]


def test_the_api_works_before_the_client_is_built(tmp_path: Path) -> None:
    http = TestClient(create_app(Settings(client_dir=tmp_path / "none", version="x")))
    assert http.get("/api/health").status_code == 200
    assert http.get("/").status_code == 404
