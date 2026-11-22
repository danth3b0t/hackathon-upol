"""/api/detours: submit a closure (eager prefetch, or a user waiting on D-15), poll its status/result.

Result fields follow detour-requirements.md §4 (camelCase, shared with the committed cache files). The background
worker starts on the first submit; it is a daemon thread, so no lifespan hook is needed.
"""

from typing import Any, Literal

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from ..errors import ApiError, responses
from . import edges as edge_geo
from .closure import InvalidClosure, key, parse
from .service import DetourService, TooManyJobs

service = DetourService()
router = APIRouter(prefix="/api/detours", tags=["detours"])


class Segment(BaseModel):
    coords: list[list[float]] = Field(description="WGS84 [lon, lat] points in travel direction (one-way pieces)")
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


class DetourKey(BaseModel):
    key: str


class DetourJob(BaseModel):
    key: str
    status: Literal["queued", "running", "done", "error", "dropped"]
    callsDone: int
    callsTotal: int
    queuePosition: int
    pendingCalls: int
    etaS: int
    message: str | None = None


class DetourResult(BaseModel):
    key: str
    cached: bool
    computedAt: str
    profileVersion: int
    legs: list[dict[str, Any]] = Field(description="detour-requirements.md §4 legs (road, direction, results, …)")
    attribution: str


def _session(request: Request) -> str:
    sess = request.scope.get("session")
    uid = sess.get("user_id") if isinstance(sess, dict) else None
    if uid:
        return f"user:{uid}"
    return f"ip:{request.client.host if request.client else 'unknown'}"


def _pieces(body: DetourRequest):
    if (body.closure is None) == (body.edges is None):
        raise ApiError(400, "invalid_closure", "Zadejte buď closure, nebo edges.")
    try:
        if body.edges is not None:
            if not body.edges or len(body.edges) > 200:
                raise InvalidClosure("edges musí obsahovat 1–200 úseků")
            return edge_geo.pieces(body.edges)
        assert body.closure is not None
        return parse({"closure": body.closure.model_dump()})
    except edge_geo.UnknownEdge as e:
        raise ApiError(400, "unknown_edge", f"Neznámý úsek sítě: {e.args[0]}") from e
    except InvalidClosure as e:
        raise ApiError(400, "invalid_closure", f"Neplatná uzavírka: {e}") from e


@router.post(
    "",
    name="submit_detours",
    response_model=DetourResult,
    responses={
        202: {"model": DetourJob, "description": "queued or running; poll GET /api/detours/{key}"},
        **responses(400, 429),
    },
)
def submit_detours(body: DetourRequest, request: Request):
    """200 + result when cached; otherwise 202 + job status."""
    pieces = _pieces(body)
    service.start()
    try:
        hit, _job = service.submit(pieces, body.priority, _session(request), body.recompute)
    except TooManyJobs:
        raise ApiError(
            429, "too_many_detour_jobs", "Příliš mnoho rozpracovaných výpočtů objížděk, zkuste to za chvíli."
        ) from None
    if hit:
        return hit
    return JSONResponse(service.status(key(pieces)), status_code=202)


@router.post("/key", name="get_detours_key", response_model=DetourKey, responses=responses(400))
def get_detours_key(body: DetourRequest):
    """Closure key without starting anything (lets the web app look the result up)."""
    return {"key": key(_pieces(body))}


@router.get(
    "/{key}",
    name="get_detours",
    response_model=DetourResult,
    responses={202: {"model": DetourJob, "description": "still computing"}, **responses(400, 404, 502)},
)
def get_detours(key: str):
    """Result (200; also the last failed result with error statuses, never cached), job status (202) or 404."""
    if len(key) != 16 or any(c not in "0123456789abcdef" for c in key):
        raise ApiError(400, "invalid_key", "Neplatný klíč.")
    if hit := service.cached(key):
        return hit
    st = service.status(key)
    if st and st["status"] in ("queued", "running"):
        return JSONResponse(st, status_code=202)
    if failed := service.error_result(key):
        return failed
    if st and st["status"] == "error":
        raise ApiError(502, "detours_failed", st.get("message") or "Výpočet objížďky se nezdařil.")
    raise ApiError(404, "detours_not_computed", "Objížďka pro tuto uzavírku zatím nebyla počítána.")
