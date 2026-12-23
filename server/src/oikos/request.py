"""What every API route needs: the database, the time, and who is asking."""

import sqlite3
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, HTTPException, Request

from . import agent_keys, auth
from .db import connect

COOKIE = "__Host-oikos"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def get_db(request: Request) -> Iterator[sqlite3.Connection]:
    db = connect(request.app.state.settings.database)
    try:
        yield db
    finally:
        db.close()


Db = Annotated[sqlite3.Connection, Depends(get_db)]


def get_now() -> datetime:
    return datetime.now(UTC)


Now = Annotated[datetime, Depends(get_now)]


def get_token(request: Request) -> str:
    """The phone sends its token in a header; a PC browser keeps it in a cookie."""
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() == "bearer" and token:
        return token
    cookie = request.cookies.get(COOKIE)
    if not cookie:
        raise HTTPException(401, "Sign in first.")
    # Other *.yalt8826.com sites count as the same site for cookies, so check for ourselves.
    came_from = request.headers.get("sec-fetch-site", "same-origin")
    if request.method not in SAFE_METHODS and came_from != "same-origin":
        raise HTTPException(403, "That request came from another site.")
    return cookie


Token = Annotated[str, Depends(get_token)]


def get_actor(db: Db, token: Token, now: Now) -> str:
    """'human', or 'agent:<name>' by the key alone: a request cannot name itself."""
    if token.startswith(agent_keys.PREFIX):
        agent = agent_keys.agent_with(db, token, now)
        if agent is None:
            raise HTTPException(401, "This agent key is wrong or was revoked.")
        return f"agent:{agent}"
    if auth.is_signed_in(db, token, now):
        return "human"
    raise HTTPException(401, "Sign in first.")


Actor = Annotated[str, Depends(get_actor)]


def get_source(request: Request) -> str:
    """Where a request really came from: Cloudflare names it, since the tunnel hides it."""
    local = request.client.host if request.client else "unknown"
    return request.headers.get("cf-connecting-ip", local)


Source = Annotated[str, Depends(get_source)]
