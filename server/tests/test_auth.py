import sqlite3
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from oikos import auth
from oikos.request import COOKIE, get_now

PASSWORD = "olive press at noon"


@pytest.fixture(autouse=True)
def quick_hashing(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setitem(auth.SCRYPT, "n", 2)


@pytest.fixture(autouse=True)
def user(db: sqlite3.Connection) -> None:
    auth.set_password(db, "Yashas", PASSWORD)


def sign_in(http: TestClient, password: str = PASSWORD, name: str = "Yashas", **more):
    headers = {"cf-connecting-ip": more.pop("source", "203.0.113.5")}
    body = {"name": name, "password": password, **more}
    return http.post("/api/auth/login", json=body, headers=headers)


def test_nothing_is_open_without_signing_in(http: TestClient) -> None:
    assert http.get("/api/auth/me").status_code == 401
    assert http.get("/api/auth/me", headers={"authorization": "Bearer wrong"}).status_code == 401


def test_a_browser_gets_a_cookie_scripts_cannot_read(http: TestClient) -> None:
    response = sign_in(http, name=" yashas ")
    assert response.json() == {}
    cookie = response.headers["set-cookie"].lower()
    assert all(part in cookie for part in ("httponly", "secure", "samesite=strict", "path=/"))
    assert http.get("/api/auth/me").json() == {"actor": "human"}


def test_the_phone_gets_a_token(http: TestClient) -> None:
    response = sign_in(http, keep="token")
    assert "set-cookie" not in response.headers
    header = {"authorization": f"Bearer {response.json()['token']}"}
    assert http.get("/api/auth/me", headers=header).status_code == 200


@pytest.mark.parametrize("wrong", [{"password": "nope"}, {"name": "someone"}])
def test_a_wrong_name_and_a_wrong_password_look_the_same(http: TestClient, wrong: dict) -> None:
    response = sign_in(http, **wrong)
    assert response.status_code == 401
    assert response.json()["detail"] == "That name and password don't match."


def test_tokens_and_passwords_are_not_stored_as_they_are(
    http: TestClient, db: sqlite3.Connection
) -> None:
    token = sign_in(http, keep="token").json()["token"]
    stored = "\n".join(db.iterdump())
    assert token not in stored
    assert PASSWORD not in stored


def test_the_sixth_wrong_try_has_to_wait_even_with_the_right_password(http: TestClient) -> None:
    for _ in range(auth.TRIES_PER_SOURCE):
        assert sign_in(http, password="wrong").status_code == 401
    blocked = sign_in(http)
    assert blocked.status_code == 429
    assert int(blocked.headers["retry-after"]) == 900
    assert sign_in(http, source="198.51.100.9").status_code == 200  # someone else is not blocked

    later = datetime.now(UTC) + timedelta(minutes=16)
    http.app.dependency_overrides[get_now] = lambda: later
    assert sign_in(http).status_code == 200


def test_many_addresses_together_are_limited_too(http: TestClient) -> None:
    for n in range(auth.TRIES_IN_ALL):
        sign_in(http, password="wrong", source=f"192.0.2.{n}")
    assert sign_in(http, source="198.51.100.9").status_code == 429


def test_signing_in_clears_earlier_wrong_tries(http: TestClient) -> None:
    for _ in range(3):
        for _ in range(auth.TRIES_PER_SOURCE - 1):
            sign_in(http, password="wrong")
        assert sign_in(http).status_code == 200


def test_signing_out_ends_that_login_only(http: TestClient) -> None:
    phone = {"authorization": f"Bearer {sign_in(http, keep='token').json()['token']}"}
    sign_in(http)
    assert http.post("/api/auth/logout").status_code == 200
    assert COOKIE not in http.cookies
    assert http.get("/api/auth/me").status_code == 401
    assert http.get("/api/auth/me", headers=phone).status_code == 200


def test_a_new_password_signs_everything_out(http: TestClient, db: sqlite3.Connection) -> None:
    sign_in(http)
    auth.set_password(db, "Yashas", "another long password")
    assert http.get("/api/auth/me").status_code == 401
    assert sign_in(http).status_code == 401


def test_a_login_lasts_while_it_is_used(http: TestClient) -> None:
    sign_in(http)
    start = datetime.now(UTC)
    for days, status in [(170, 200), (340, 200), (530, 401)]:  # the last gap is 190 days
        http.app.dependency_overrides[get_now] = lambda days=days: start + timedelta(days=days)
        assert http.get("/api/auth/me").status_code == status, days


def test_another_site_cannot_use_the_cookie(http: TestClient) -> None:
    sign_in(http)
    sibling = {"sec-fetch-site": "same-site"}
    assert http.post("/api/auth/logout", headers=sibling).status_code == 403
    assert http.post("/api/auth/logout", headers={"sec-fetch-site": "same-origin"}).is_success


def test_only_the_phone_app_may_call_from_another_address(http: TestClient) -> None:
    ask = {
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
    }
    phone = http.options("/api/auth/login", headers={"origin": "https://localhost", **ask})
    other = http.options("/api/auth/login", headers={"origin": "https://evil.example", **ask})
    assert phone.headers["access-control-allow-origin"] == "https://localhost"
    assert "access-control-allow-credentials" not in phone.headers
    assert "access-control-allow-origin" not in other.headers


def test_a_weak_or_empty_login_is_refused(db: sqlite3.Connection) -> None:
    with pytest.raises(ValueError, match="10 characters"):
        auth.set_password(db, "Yashas", "short")
    with pytest.raises(ValueError, match="empty"):
        auth.set_password(db, "  ", PASSWORD)
