"""/api/auth: signing in and out."""

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, StringConstraints

from . import auth
from .request import COOKIE, Actor, Db, Now, Source, Token

router = APIRouter(prefix="/auth")
COOKIE_AGE = 400 * 24 * 3600  # the longest a browser allows


class SignIn(BaseModel):
    name: Annotated[str, StringConstraints(max_length=100)]
    password: Annotated[str, StringConstraints(max_length=1000)]
    # The phone app keeps the token itself. A browser gets a cookie that scripts cannot read.
    keep: Literal["token", "cookie"] = "cookie"


@router.post("/login")
def login(
    body: SignIn, request: Request, response: Response, db: Db, now: Now, source: Source
) -> dict[str, str]:
    device = request.headers.get("user-agent", "")
    try:
        token = auth.sign_in(db, body.name, body.password, source=source, device=device, now=now)
    except auth.TooManyTries:
        wait = int(auth.TRIES_WINDOW.total_seconds())
        raise HTTPException(
            429, "Too many wrong tries. Wait 15 minutes.", {"Retry-After": str(wait)}
        ) from None
    if token is None:
        raise HTTPException(401, "That name and password don't match.")
    if body.keep == "token":
        return {"token": token}
    response.set_cookie(
        COOKIE, token, max_age=COOKIE_AGE, secure=True, httponly=True, samesite="strict"
    )
    return {}


@router.post("/logout")
def logout(response: Response, db: Db, token: Token) -> dict[str, str]:
    auth.sign_out(db, token)
    response.delete_cookie(COOKIE, secure=True, httponly=True, samesite="strict")
    return {}


@router.get("/me")
def me(actor: Actor) -> dict[str, str]:
    return {"actor": actor}
