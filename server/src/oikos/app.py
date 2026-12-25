"""The web app: the API under /api, and the built client everywhere else."""

import asyncio
from contextlib import asynccontextmanager, suppress
from pathlib import Path

from fastapi import APIRouter, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response

from . import (
    api_activities,
    api_app,
    api_auth,
    api_events,
    api_history,
    api_meals,
    api_notes,
    api_sessions,
    api_street,
    backups,
)
from .config import Settings
from .db import connect, migrate
from .request import Db

SECURITY_HEADERS = {
    "Content-Security-Policy": (
        "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; "
        "object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
    ),
    "Referrer-Policy": "same-origin",
    "Strict-Transport-Security": "max-age=31536000",
    "X-Content-Type-Options": "nosniff",
}
# Vite puts a content hash in every name under assets/, so those never change.
CACHE_FOREVER = "public, max-age=31536000, immutable"
CACHE_CHECK_FIRST = "no-cache"
READ = ["GET", "HEAD"]
ANY_METHOD = [*READ, "POST", "PUT", "PATCH", "DELETE"]
# The page inside the phone app has this address, and asks this server for data.
PHONE_APP = "https://localhost"
# Read into memory before anyone is asked who they are. The largest honest one is a meal's photo.
LONGEST_REQUEST = 6 * 1024 * 1024


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    # No public API pages: the address is open to the internet.
    app = FastAPI(title="OIKOS", docs_url=None, redoc_url=None, openapi_url=None, lifespan=_start)
    app.state.settings = settings

    @app.middleware("http")
    async def add_headers(request: Request, call_next) -> Response:
        if _came_over_plain_http(request):
            return RedirectResponse(request.url.replace(scheme="https"), status_code=308)
        if int(request.headers.get("content-length") or 0) > LONGEST_REQUEST:
            return JSONResponse({"detail": "That is too large."}, status_code=413)
        response = await call_next(request)
        response.headers.update(SECURITY_HEADERS)
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[PHONE_APP],
        allow_methods=ANY_METHOD,
        allow_headers=["Authorization", "Content-Type"],
        max_age=24 * 3600,
    )

    api = APIRouter(prefix="/api")

    @api.api_route("/health", methods=READ)
    def health(db: Db) -> dict[str, object]:
        db.execute("select count(*) from user")
        return {"ok": True, "version": settings.version}

    api.include_router(api_auth.router)
    api.include_router(api_street.router)
    api.include_router(api_sessions.router)
    api.include_router(api_events.router)
    api.include_router(api_activities.router)
    api.include_router(api_notes.router)
    api.include_router(api_meals.router)
    api.include_router(api_history.router)
    api.include_router(api_app.router)

    # Last of the API routes: a wrong path is a 404, never the client's page.
    @api.api_route("/{path:path}", methods=ANY_METHOD, include_in_schema=False)
    def no_such_route(path: str) -> None:
        raise HTTPException(404, "There is nothing at this address.")

    app.include_router(api)

    @app.api_route("/{path:path}", methods=READ, include_in_schema=False)
    def client(path: str) -> FileResponse:
        return _client_file(settings.client_dir, path)

    return app


@asynccontextmanager
async def _start(app: FastAPI):
    """Brings the database up to date before the first request, then looks after the backups."""
    app.state.settings.prepare()
    db = connect(app.state.settings.database)
    migrate(db)
    db.close()
    nights = asyncio.create_task(backups.every_night(app.state.settings))
    yield
    nights.cancel()
    with suppress(asyncio.CancelledError):
        await nights


def _came_over_plain_http(request: Request) -> bool:
    """Cloudflare answers http as well as https, and says in this header which one it was."""
    return '"scheme":"http"' in request.headers.get("cf-visitor", "").replace(" ", "")


def _client_file(root: Path, path: str) -> FileResponse:
    """A built file if there is one, otherwise the app's page, which does its own routing."""
    root = root.resolve()
    wanted = (root / path).resolve()
    if wanted.is_relative_to(root) and wanted.is_file():
        in_assets = wanted.is_relative_to(root / "assets")
        return FileResponse(
            wanted, headers={"Cache-Control": CACHE_FOREVER if in_assets else CACHE_CHECK_FIRST}
        )
    # A missing script or picture must fail, not arrive as a page.
    if Path(path).suffix or not (root / "index.html").is_file():
        raise HTTPException(404, "There is nothing at this address.")
    return FileResponse(root / "index.html", headers={"Cache-Control": CACHE_CHECK_FIRST})
