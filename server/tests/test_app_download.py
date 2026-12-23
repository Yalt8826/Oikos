from fastapi.testclient import TestClient

from oikos.config import Settings


def test_before_anything_is_published(http: TestClient) -> None:
    assert http.get("/api/app").json() is None
    assert http.get("/api/app/oikos.apk").status_code == 404


def test_the_newest_app_can_be_downloaded_without_a_login(
    http: TestClient, settings: Settings
) -> None:
    settings.app_dir.mkdir()
    (settings.app_dir / "oikos.json").write_text('{"code": 42, "version": "v0.1"}')
    (settings.app_dir / "oikos.apk").write_bytes(b"PK the app")

    assert http.get("/api/app").json() == {"code": 42, "version": "v0.1"}
    apk = http.get("/api/app/oikos.apk")
    assert apk.content == b"PK the app"
    assert apk.headers["content-type"] == "application/vnd.android.package-archive"
    # Cloudflare keeps .apk files by default, which would hand out an old one.
    assert apk.headers["cache-control"] == "no-store"
