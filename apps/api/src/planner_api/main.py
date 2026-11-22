import mimetypes
import shutil
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.routing import APIRoute
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import sessionmaker
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.sessions import SessionMiddleware

from . import auth, closures, detours, errors, impact
from .db import make_engine, migrate
from .jobs import JobManager
from .network import Network
from .runner import FakeRunner, Runner, SubprocessRunner
from .seed import seed
from .settings import Settings, get_settings
from .snap import Snapper

mimetypes.add_type("application/geo+json", ".geojson")
mimetypes.add_type("application/vnd.pmtiles", ".pmtiles")


# The web build writes .br/.gz copies next to these (apps/web/precompressed.ts); never for .pmtiles (range requests).
PRECOMPRESSED = (".js", ".css", ".html", ".svg", ".json", ".geojson")


class SpaStaticFiles(StaticFiles):
    """Built SPA: real files as is (precompressed copy when the client accepts it); extension-less non-API paths fall
    back to index.html (client-side routing)."""

    def precompressed(self, path: str, scope) -> FileResponse | None:
        if not path.endswith(PRECOMPRESSED):
            return None
        accept = dict(scope.get("headers") or []).get(b"accept-encoding", b"").decode("latin-1")
        tokens = set()
        for part in accept.split(","):
            name, _, params = part.partition(";")
            if params.replace(" ", "").lower() not in ("q=0", "q=0.0", "q=0.00", "q=0.000"):  # q=0 = refused
                tokens.add(name.strip().lower())
        for encoding, suffix in (("br", ".br"), ("gzip", ".gz")):
            if encoding not in tokens:
                continue
            full, stat = self.lookup_path(path + suffix)
            if stat is None:
                continue
            media = mimetypes.guess_type(path)[0] or "application/octet-stream"
            return FileResponse(
                full,
                stat_result=stat,
                media_type=media,
                headers={"Content-Encoding": encoding, "Vary": "Accept-Encoding"},
            )
        return None

    async def get_response(self, path: str, scope):
        try:
            response = self.precompressed(path, scope) or await super().get_response(path, scope)
            if path.startswith("assets/") and response.status_code == 200:
                # Vite emits content-hashed file names under assets/
                response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
            elif response.media_type == "text/html":
                response.headers["Cache-Control"] = "no-cache"
            return response
        except StarletteHTTPException as e:
            # Only client-side routes fall back: extension-less paths outside /api. A missing file
            # (e.g. tiles/olomouc.pmtiles, data/x.json, assets/old-hash.js) stays a 404.
            if e.status_code != 404 or path == "api" or path.startswith("api/") or "." in path.rsplit("/", 1)[-1]:
                raise
            return await super().get_response("index.html", scope)


def route_id(route: APIRoute) -> str:
    return route.name


def make_runner(settings: Settings) -> Runner:
    if settings.sim_runner == "fake":
        return FakeRunner(step_s=0.5)
    return SubprocessRunner(settings.sim_dir)


def create_app(
    settings: Settings | None = None,
    runner: Runner | None = None,
    network: Network | None = None,
    snapper: Snapper | None = None,
) -> FastAPI:
    settings = settings or get_settings()
    if settings.demo_login and settings.env not in ("demo", "dev", "test"):
        raise RuntimeError("PLANNER_DEMO_LOGIN=1 is only allowed with PLANNER_ENV=demo|dev|test")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.network = network or Network.load(settings.network_path, settings.owners_csv)
        engine = make_engine(settings.db_path)
        migrate(engine)
        app.state.sessionmaker = sessionmaker(engine, expire_on_commit=False)
        if settings.seed_demo:
            with app.state.sessionmaker() as db:
                seed(db, app.state.network)
        # Our run index is per process; the engine's own namespaced cache makes repeat runs cheap cache hits.
        shutil.rmtree(settings.cache_dir / "runs", ignore_errors=True)
        app.state.snapper = snapper or Snapper(settings.sim_dir)
        app.state.jobs = JobManager(runner or make_runner(settings), settings.cache_dir, settings.impact_slots)
        yield
        await app.state.jobs.shutdown()
        engine.dispose()

    app = FastAPI(
        title="Plánovač uzavírek · Olomouc API",
        version="0.1.0",
        lifespan=lifespan,
        generate_unique_id_function=route_id,
    )
    app.state.settings = settings
    errors.install(app)
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(
        SessionMiddleware,
        secret_key=settings.session_secret,
        session_cookie="planner_session",
        same_site="lax",
        https_only=settings.env == "prod",
    )
    app.include_router(auth.router)
    app.include_router(closures.router)
    app.include_router(impact.router)
    app.include_router(detours.router)

    @app.get("/api/health", name="health", tags=["meta"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    if settings.web_dist and Path(settings.web_dist).is_dir():
        app.mount("/", SpaStaticFiles(directory=settings.web_dist, html=True), name="web")
    return app


def app() -> FastAPI:
    """Factory for `uvicorn --factory planner_api.main:app`."""
    return create_app()
