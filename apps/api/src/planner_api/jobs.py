"""Impact jobs: per-day groups → runs (content-addressed, shared between jobs, never caching errors)."""

import asyncio
import contextlib
import json
import logging
import time
import uuid
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

from .days import Group
from .runner import RunError, Runner
from .schemas import ImpactGroup, ImpactJob, ImpactSummary, JobStatus, RunStatus, StreetChange

log = logging.getLogger(__name__)

TERMINAL = ("done", "error", "cancelled")
SETTLED = ("done", "unavailable")  # nothing more to compute for now


@dataclass
class Run:
    key: str
    spec: dict
    status: RunStatus = "queued"
    stage: str | None = None
    progress: float = 0.0
    error: str | None = None
    cached: bool = False
    task: asyncio.Task | None = None
    summary: ImpactSummary | None = None


@dataclass
class Job:
    id: str
    closure_id: int
    revision: int
    focus_date: date | None
    groups: list[Group]
    created_by: str
    started: float = field(default_factory=time.monotonic)
    finished: float | None = None
    cancelled: bool = False
    reused: set[str] = field(default_factory=set)  # keys already done when the job started


class JobManager:
    def __init__(self, runner: Runner, cache_dir: Path, slots: int):
        self.runner = runner
        self.cache_dir = cache_dir
        self.slots = asyncio.Semaphore(slots)
        self.runs: dict[str, Run] = {}
        self.jobs: dict[str, Job] = {}
        self.changed = asyncio.Condition()

    def result_path(self, key: str) -> Path:
        return self.cache_dir / "runs" / f"{key}.json"

    def summary(self, run: Run) -> ImpactSummary | None:
        if run.status != "done":
            return None
        if run.summary is None:
            try:
                run.summary = summarise(json.loads(self.result_path(run.key).read_bytes()))
            except (OSError, ValueError, KeyError, TypeError) as e:
                log.warning("cannot summarise run %s: %s", run.key, e)
                return None
        return run.summary

    def ensure(self, key: str, spec: dict) -> Run:
        """Start a run unless it is done or already in flight (identical requests coalesce on the key)."""
        run = self.run_state(key, spec)
        if run.status in ("error", "cancelled", "unavailable"):
            run.status, run.error, run.progress, run.stage = "queued", None, 0.0, None
        if run.status == "queued" and run.task is None:
            run.task = asyncio.get_running_loop().create_task(self._execute(run))
        return run

    def run_state(self, key: str, spec: dict | None = None) -> Run:
        run = self.runs.get(key)
        if run is None:
            run = self.runs[key] = Run(key=key, spec=spec or {})
            if self.result_path(key).exists():
                run.status, run.progress, run.cached = "done", 1.0, True
        return run

    async def _notify(self) -> None:
        async with self.changed:
            self.changed.notify_all()

    def _touch(self) -> None:
        asyncio.get_running_loop().create_task(self._notify())

    def start(self, closure_id: int, revision: int, focus: date | None, groups: list[Group], user_id: str) -> Job:
        job = Job(uuid.uuid4().hex[:12], closure_id, revision, focus, groups, user_id)
        self.jobs[job.id] = job
        for g in groups:  # groups are already ordered: focus date first; tasks start (and take slots) in order
            if self.ensure(g.key, g.spec).status == "done":
                job.reused.add(g.key)
        self._touch()
        return job

    async def _execute(self, run: Run) -> None:
        try:
            async with self.slots:
                run.status, run.stage, run.progress = "running", "prepare", 0.0
                self._touch()

                def progress(stage: str | None, value: float) -> None:
                    run.stage, run.progress = stage or run.stage, max(0.0, min(1.0, value))
                    self._touch()

                run.cached = await self.runner.run(run.key, run.spec, self.result_path(run.key), progress)
            run.status, run.progress, run.stage = "done", 1.0, None
        except asyncio.CancelledError:
            run.status, run.stage = "cancelled", None
        except RunError as e:
            run.status, run.error = ("unavailable" if e.code == "missing_base" else "error"), str(e)
        except Exception as e:  # never cache errors; report them
            run.status, run.error = "error", f"Výpočet selhal: {e}"
        finally:
            run.task = None
            await self._notify()

    def cancel(self, job: Job) -> None:
        job.cancelled = True
        in_use = {
            g.key
            for other in self.jobs.values()
            if other is not job and self.status(other) not in TERMINAL
            for g in other.groups
        }
        for g in job.groups:
            run = self.runs.get(g.key)
            if run and run.task and g.key not in in_use:
                run.task.cancel()
        self._touch()

    def status(self, job: Job) -> JobStatus:
        states = [self.run_state(g.key).status for g in job.groups]
        if job.cancelled and any(s not in SETTLED for s in states):
            return "cancelled"
        if all(s in SETTLED for s in states):
            return "done"
        if any(s in ("queued", "running") for s in states):
            return "running" if any(s in ("running", "done") for s in states) else "queued"
        return "error"

    def snapshot(self, job: Job) -> ImpactJob:
        groups = []
        for g in job.groups:
            run = self.run_state(g.key)
            groups.append(
                ImpactGroup(
                    key=g.key,
                    day_type=g.day_type,
                    dates=g.dates,
                    other_closure_ids=g.other_ids,
                    status=run.status,
                    stage=run.stage,
                    progress=run.progress,
                    cached=run.cached or g.key in job.reused,
                    error=run.error,
                    result_url=f"/api/impact-runs/{g.key}" if run.status == "done" else None,
                    summary=self.summary(run),
                )
            )
        status = self.status(job)
        if status in TERMINAL and job.finished is None:
            job.finished = time.monotonic()
        done = sum(1 for g in groups if g.status == "done")
        errors = [g.error for g in groups if g.error]
        return ImpactJob(
            id=job.id,
            closure_id=job.closure_id,
            revision=job.revision,
            focus_date=job.focus_date,
            status=status,
            progress=round(sum(g.progress for g in groups) / len(groups), 3) if groups else 1.0,
            elapsed_s=round((job.finished or time.monotonic()) - job.started, 1),
            groups_done=done,
            groups_total=len(groups),
            error=errors[0] if status == "error" and errors else None,
            groups=groups,
        )

    async def wait_change(self, timeout: float) -> None:
        async with self.changed:
            with contextlib.suppress(TimeoutError):
                await asyncio.wait_for(self.changed.wait(), timeout)

    async def shutdown(self) -> None:
        tasks = [r.task for r in self.runs.values() if r.task]
        for t in tasks:
            t.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


def summarise(result: dict) -> ImpactSummary:
    report = result.get("report", {})
    delta = result.get("delta")
    flags = report.get("flags", {})
    exposure = report.get("exposure")
    return ImpactSummary(
        calibrated=bool(result.get("meta", {}).get("calibrated", False)),
        veh_hours_delta=delta["vehHours"] if delta else None,
        lost=report.get("lost", 0),
        lost_veh_h=report.get("lostVehH", 0.0),
        depart_on_closed=report.get("departOnClosed", 0),
        no_detour=report.get("noDetour", 0),
        teleports_extra=report.get("teleports", {}).get("extra", 0),
        exposure_vehicles=exposure.get("vehicles") if exposure else None,
        lost_trips=bool(flags.get("lostTrips", False)),
        no_exposure=bool(flags.get("noExposure", False)),
        streets=[StreetChange(name=s["name"], d_flow=s["dFlow"]) for s in (delta or {}).get("streets", [])],
    )
