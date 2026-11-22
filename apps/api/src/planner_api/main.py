import importlib
import mimetypes
import shutil
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, FastAPI
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.routing import APIRoute
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import sessionmaker
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.sessions import SessionMiddleware

from . import auth, closures, errors, impact
from .db import make_engine, migrate
from .jobs import JobManager
from .network import Network
from .runner import FakeRunner, Runner, SubprocessRunner
from .seed import seed
from .settings import Settings, get_settings

mimetypes.add_type("application/geo+json", ".geojson")
mimetypes.add_type("application/vnd.pmtiles", ".pmtiles")


class SpaStaticFiles(StaticFiles):
    """Built SPA: real files as is, any other non-API path falls back to index.html (client-side routing)."""

    async def get_response(self, path: str, scope):
        try:
            response = await super().get_response(path, scope)
            if path.startswith("assets/") and response.status_code == 200:
                # Vite emits content-hashed file names under assets/
                response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
            elif response.media_type == "text/html":
                response.headers["Cache-Control"] = "no-cache"
            return response
        except StarletteHTTPException as e:
            if e.status_code != 404 or path == "api" or path.startswith("api/"):
                raise
            return await super().get_response("index.html", scope)


def route_id(route: APIRoute) -> str:
    return route.name


def detours_router() -> APIRouter:
    """The detours agent's router (planner_api.detours.router) or a placeholder until it lands."""
    try:
        module = importlib.import_module("planner_api.detours")
    except ModuleNotFoundError as e:
        if e.name not in ("planner_api.detours",):
            raise
        from .detours_placeholder import router

        return router
    return module.router


def make_runner(settings: Settings) -> Runner:
    if settings.sim_runner == "fake":
        return FakeRunner(step_s=0.5)
    return SubprocessRunner(settings.sim_dir)


def create_app(
    settings: Settings | None = None, runner: Runner | None = None, network: Network | None = None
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
    app.include_router(detours_router())

    @app.get("/api/health", name="health", tags=["meta"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    if settings.web_dist and Path(settings.web_dist).is_dir():
        app.mount("/", SpaStaticFiles(directory=settings.web_dist, html=True), name="web")
    return app


def app() -> FastAPI:
    """Factory for `uvicorn --factory planner_api.main:app`."""
    return create_app()
