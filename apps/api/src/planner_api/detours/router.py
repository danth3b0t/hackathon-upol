"""/api/detours: submit (eager prefetch or waiting), poll status/result. Include with app.include_router(router) and
call service.start()/stop() in the app lifespan (or use detours.router.lifespan)."""

from contextlib import asynccontextmanager
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import edges as edge_geo
from .closure import InvalidClosure, key, parse
from .service import DetourService, TooManyJobs

service = DetourService()
router = APIRouter(prefix="/api/detours", tags=["detours"])


@asynccontextmanager
async def lifespan(_app):
    service.start()
    try:
        yield
    finally:
        service.stop()


class Segment(BaseModel):
    coords: list[list[float]]
    name: str | None = None
    oneway: bool = False


class ClosureIn(BaseModel):
    segments: list[Segment]


class DetourRequest(BaseModel):
    closure: ClosureIn | None = None
    edges: list[str] | None = Field(
        None, description="SUMO edge ids; alternative to closure (OSM geometry is looked up)"
    )
    priority: Literal["waiting", "draft", "backfill"] = "draft"
    recompute: bool = False


def _session(request: Request) -> str:
    sess = request.scope.get("session")
    if isinstance(sess, dict):
        uid = sess.get("user_id") or sess.get("userId") or sess.get("id")
        if uid:
            return f"user:{uid}"
    return f"ip:{request.client.host if request.client else 'unknown'}"


def _pieces(body: DetourRequest):
    if (body.closure is None) == (body.edges is None):
        raise HTTPException(400, detail="Zadejte buď closure, nebo edges.")
    try:
        if body.edges is not None:
            if not body.edges or len(body.edges) > 200:
                raise InvalidClosure("edges musí obsahovat 1–200 úseků")
            return edge_geo.pieces(body.edges)
        return parse({"closure": body.closure.model_dump()})
    except edge_geo.UnknownEdge as e:
        raise HTTPException(400, detail=f"Neznámý úsek sítě: {e.args[0]}") from e
    except InvalidClosure as e:
        raise HTTPException(400, detail=f"Neplatná uzavírka: {e}") from e


@router.post("", responses={202: {"description": "job queued or running"}})
def submit(body: DetourRequest, request: Request):
    """200 + result when cached; otherwise 202 + job status (poll GET /api/detours/{key})."""
    pieces = _pieces(body)
    try:
        hit, _job = service.submit(pieces, body.priority, _session(request), body.recompute)
    except TooManyJobs:
        raise HTTPException(429, detail="Příliš mnoho rozpracovaných výpočtů objížděk, zkuste to za chvíli.") from None
    if hit:
        return hit
    return JSONResponse(service.status(key(pieces)), status_code=202)


@router.post("/key")
def closure_key(body: DetourRequest):
    """Closure key without starting anything (lets the web app look the result up)."""
    return {"key": key(_pieces(body))}


@router.get("/{key}", responses={202: {"description": "still computing"}})
def get(key: str):
    """Result (200), job status (202), last failed result with error statuses (200, not cached) or 404."""
    if len(key) != 16 or any(c not in "0123456789abcdef" for c in key):
        raise HTTPException(400, detail="Neplatný klíč.")
    if hit := service.cached(key):
        return hit
    st = service.status(key)
    if st and st["status"] in ("queued", "running"):
        return JSONResponse(st, status_code=202)
    if failed := service.error_result(key):
        return failed
    if st:
        return JSONResponse(st, status_code=202 if st["status"] != "error" else 502)
    raise HTTPException(404, detail="Objížďka pro tuto uzavírku zatím nebyla počítána.")
