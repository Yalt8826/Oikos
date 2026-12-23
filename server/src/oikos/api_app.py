"""The phone app itself: which version is the newest, and the file.

Open to anyone, because Android downloads it without a login. The file holds the same screens this
address already serves, and nothing personal.
"""

import json

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel

router = APIRouter(prefix="/app")


class Newest(BaseModel):
    code: int
    """Only ever grows: the number of commits."""
    version: str


@router.get("")
def newest(request: Request) -> Newest | None:
    about = request.app.state.settings.app_dir / "oikos.json"
    return Newest(**json.loads(about.read_text())) if about.is_file() else None


@router.api_route("/oikos.apk", methods=["GET", "HEAD"])
def download(request: Request) -> FileResponse:
    apk = request.app.state.settings.app_dir / "oikos.apk"
    if not apk.is_file():
        raise HTTPException(404, "No app has been published yet.")
    return FileResponse(
        apk, media_type="application/vnd.android.package-archive", filename="oikos.apk"
    )
