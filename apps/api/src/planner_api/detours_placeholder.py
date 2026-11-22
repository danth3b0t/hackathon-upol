"""Stand-in for planner_api.detours (owned by the detours agent) until its router lands."""

from fastapi import APIRouter

from .errors import ApiError, responses

router = APIRouter(prefix="/api/detours", tags=["detours"])


@router.get("/status", name="get_detours_status", responses=responses(503))
def get_detours_status() -> dict:
    raise ApiError(503, "detours_unavailable", "Návrhy objížděk zatím nejsou k dispozici.")
