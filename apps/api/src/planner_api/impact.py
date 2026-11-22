import json
from collections.abc import AsyncIterable
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import FileResponse
from fastapi.sse import EventSourceResponse, ServerSentEvent
from sqlalchemy import select

from . import days, models, presenters, rules
from .auth import AuthUser, Db, OptionalUser
from .closures import load
from .errors import ApiError, responses
from .jobs import TERMINAL, Job, JobManager
from .schemas import (
    DayRunCreate,
    DayState,
    DetourLoad,
    DetourLoadQuery,
    ImpactDay,
    ImpactJob,
    ImpactJobCreate,
    RunStatus,
)

router = APIRouter(prefix="/api", tags=["impact"])


def get_jobs(request: Request) -> JobManager:
    return request.app.state.jobs


Jobs = Annotated[JobManager, Depends(get_jobs)]


def all_closures(db) -> list[models.Closure]:
    return list(db.scalars(select(models.Closure).where(models.Closure.status.in_(rules.ACTIVE_STATUSES))))


@router.post(
    "/closures/{closure_id}/impact", name="start_impact_job", status_code=202, responses=responses(401, 403, 404, 422)
)
async def start_impact_job(closure_id: int, body: ImpactJobCreate, db: Db, user: AuthUser, jobs: Jobs) -> ImpactJob:
    """Start (or reuse cached) per-day runs for a closure. Groups: same day type + same approved closures in force."""
    # async: the job manager lives on the event loop (DB work here is a few short SQLite reads).
    c = load(db, closure_id, user)
    if not (rules.is_owner(user, c) or rules.is_reviewer(user, c)):
        raise ApiError(403, "forbidden", "Dopad může spočítat jen žadatel nebo posuzovatel.")
    groups = days.groups_for(c, all_closures(db), body.focus_date)
    if not groups:
        raise ApiError(422, "no_days", "Ve zvoleném termínu není žádný den uzavírky.")
    job = jobs.start(c.id, c.revision, body.focus_date, groups, user.id)
    return jobs.snapshot(job)


def run_status(jobs: JobManager, key: str) -> RunStatus:
    run = jobs.runs.get(key)
    if run and run.status != "cancelled":
        return run.status
    return "done" if jobs.result_path(key).exists() else "missing"


@router.get("/closures/{closure_id}/impact/days", name="list_impact_days", responses=responses(404))
def list_impact_days(
    closure_id: int,
    db: Db,
    user: OptionalUser,
    jobs: Jobs,
    date_from: Annotated[date | None, Query(alias="from")] = None,
    date_to: Annotated[date | None, Query(alias="to")] = None,
) -> list[ImpactDay]:
    """Per-date impact state for the D-07 day strip (no computation is started; use POST …/impact)."""
    c = load(db, closure_id, user)
    out = []
    for g in days.groups_for(c, all_closures(db), None):
        status = run_status(jobs, g.key)
        run = jobs.runs.get(g.key)
        summary = jobs.summary(jobs.run_state(g.key)) if status == "done" else None
        for d in g.dates:
            if (date_from and d < date_from) or (date_to and d > date_to):
                continue
            out.append(
                ImpactDay(
                    date=d,
                    day_type=g.day_type,
                    holiday=days.holiday_name(d),
                    key=g.key,
                    other_closure_ids=g.other_ids,
                    status=status,
                    error=run.error if run else None,
                    result_url=f"/api/impact-runs/{g.key}" if status == "done" else None,
                    summary=summary,
                )
            )
    return sorted(out, key=lambda x: x.date)


def get_job(job_id: str, jobs: JobManager, user: models.User) -> Job:
    job = jobs.jobs.get(job_id)
    if job is None or job.created_by != user.id:
        raise ApiError(404, "not_found", "Výpočet nebyl nalezen.")
    return job


@router.get("/impact-jobs/{job_id}", name="get_impact_job", responses=responses(401, 404))
def get_impact_job(job_id: str, user: AuthUser, jobs: Jobs) -> ImpactJob:
    return jobs.snapshot(get_job(job_id, jobs, user))


@router.get(
    "/impact-jobs/{job_id}/events",
    name="stream_impact_job",
    response_class=EventSourceResponse,
    responses=responses(401, 404),
)
async def stream_impact_job(job_id: str, user: AuthUser, jobs: Jobs) -> AsyncIterable[ImpactJob]:
    """SSE stream of job snapshots; ends after a terminal status. GET /impact-jobs/{id} is the polling fallback."""
    job = get_job(job_id, jobs, user)
    seq = 0
    last = None
    while True:
        snap = jobs.snapshot(job)
        dump = snap.model_dump_json()
        if dump != last:
            seq += 1
            last = dump
            yield ServerSentEvent(data=snap, id=str(seq))
        if snap.status in TERMINAL:
            return
        await jobs.wait_change(1.0)


@router.delete("/impact-jobs/{job_id}", name="cancel_impact_job", responses=responses(401, 404))
async def cancel_impact_job(job_id: str, user: AuthUser, jobs: Jobs) -> ImpactJob:
    job = get_job(job_id, jobs, user)
    jobs.cancel(job)
    return jobs.snapshot(job)


@router.get(
    "/impact-runs/{key}",
    name="get_impact_run",
    response_class=FileResponse,
    responses={
        200: {"content": {"application/json": {}}, "description": "simulation result (apps/sim/CONTRACT.md)"},
        **responses(404),
    },
)
def get_impact_run(key: str, jobs: Jobs) -> FileResponse:
    if not key.isalnum() or len(key) > 64:
        raise ApiError(404, "not_found", "Výsledek výpočtu nebyl nalezen.")
    path = jobs.result_path(key)
    if not path.exists():
        raise ApiError(404, "not_found", "Výsledek výpočtu nebyl nalezen.")
    return FileResponse(
        path, media_type="application/json", headers={"Cache-Control": "public, max-age=31536000, immutable"}
    )


def day_state(db, jobs: JobManager, on: date, hour: int) -> DayState:
    forced = days.in_force(all_closures(db), on)
    dtype = days.day_type(on)
    key = days.run_key(dtype, None, forced) if forced else None
    status: RunStatus | None = run_status(jobs, key) if key else None
    run = jobs.runs.get(key) if key else None
    return DayState(
        date=on,
        hour=hour,
        day_type=dtype,
        holiday=days.holiday_name(on),
        closures_in_force=[presenters.summary(c) for c in forced],
        closures_at_hour=[c.id for c in forced if c.hour_from <= hour < c.hour_to],
        snapshot="scenario" if forced else "base",
        run_key=key,
        run_status=status,
        run_error=run.error if run else None,
        result_url=f"/api/impact-runs/{key}" if status == "done" else None,
    )


@router.post(
    "/impact-runs/{key}/detour-load",
    name="get_detour_load",
    responses=responses(404, 422, 502, 504),
)
async def get_detour_load(key: str, body: DetourLoadQuery, request: Request, jobs: Jobs) -> DetourLoad:
    """Busiest street on a detour route ("nejvíce zatížená ulice +N voz/h") for one impact result (one day group)."""
    path = jobs.result_path(key) if key.isalnum() and len(key) <= 64 else None
    if path is None or not path.exists():
        raise ApiError(404, "not_found", "Výsledek výpočtu nebyl nalezen.")
    result = json.loads(path.read_bytes())
    return await request.app.state.snapper.load(result, body)


@router.get("/day-state", name="get_day_state", tags=["map"], responses=responses(422))
def get_day_state(
    db: Db,
    jobs: Jobs,
    on: Annotated[date, Query(alias="date")],
    hour: Annotated[int, Query(ge=0, le=23)] = 8,
) -> DayState:
    """Which traffic snapshot the map shows for a date + hour: day type and approved closures in force.

    snapshot = base → use the static day-type base; scenario → the run at result_url (start it with POST /day-runs)."""
    return day_state(db, jobs, on, hour)


@router.post("/day-runs", name="start_day_run", tags=["map"], status_code=202, responses=responses(422))
async def start_day_run(body: DayRunCreate, db: Db, jobs: Jobs) -> DayState:
    """Compute the day state (approved closures in force) for a date; no-op when cached or running."""
    forced = days.in_force(all_closures(db), body.date)
    if forced:
        dtype = days.day_type(body.date)
        jobs.ensure(days.run_key(dtype, None, forced), days.run_spec(dtype, None, forced))
    return day_state(db, jobs, body.date, 8)
