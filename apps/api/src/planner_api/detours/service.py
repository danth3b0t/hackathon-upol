"""Background detour jobs: one worker thread (Valhalla is serialised anyway), a priority queue, dedupe by closure key,
supersede of a session's unstarted draft work, a per-session cap and progress for polling."""

import heapq
import itertools
import logging
import threading
import time
from dataclasses import dataclass, field
from typing import Literal

from . import cache, config
from .closure import Piece, key, normalise, stretches
from .method import CATEGORIES, compute
from .valhalla import Valhalla

log = logging.getLogger(__name__)

Priority = Literal["waiting", "draft", "backfill"]
RANK = {"waiting": 0, "draft": 1, "backfill": 2}
MAX_PENDING_PER_SESSION = 4
CALLS_PER_CATEGORY = 3
CALL_S = 0.35  # typical public-server latency on top of the gate gap
KEEP_FINISHED_S = 600


class TooManyJobs(Exception):
    pass


@dataclass
class Job:
    key: str
    pieces: list[Piece]
    rank: int
    sessions: set[str]
    calls_total: int
    status: str = "queued"  # queued | running | done | error | dropped
    calls_done: int = 0
    message: str | None = None
    finished_at: float | None = None
    seq: int = 0
    draft_of: set[str] = field(default_factory=set)  # sessions for which this is the current draft selection


def estimate_calls(pieces: list[Piece]) -> int:
    dirs = sum(1 if s.oneway else 2 for s in stretches(pieces))
    return dirs * len(CATEGORIES) * CALLS_PER_CATEGORY


class DetourService:
    def __init__(self, router: Valhalla | None = None, cache_dir=None):
        self._router = router
        self.cache_dir = cache_dir
        self.jobs: dict[str, Job] = {}
        self._heap: list[tuple[int, int, str]] = []
        self._seq = itertools.count()
        self._cv = threading.Condition()
        self._thread: threading.Thread | None = None
        self._stop = False
        self._errors: dict[str, dict] = {}

    @property
    def router(self) -> Valhalla:
        if self._router is None:
            self._router = Valhalla()
        return self._router

    # lifecycle -----------------------------------------------------------------
    def start(self):
        with self._cv:
            if self._thread is None:
                self._stop = False
                self._thread = threading.Thread(target=self._loop, name="detours", daemon=True)
                self._thread.start()

    def stop(self):
        with self._cv:
            self._stop = True
            self._cv.notify_all()
        if self._thread:
            self._thread.join(timeout=5)
        self._thread = None

    # api -----------------------------------------------------------------------
    def cached(self, k: str) -> dict | None:
        return cache.get(k, self.cache_dir)

    def submit(
        self, pieces: list[Piece], priority: Priority = "draft", session: str = "anon", recompute: bool = False
    ) -> tuple[dict | None, Job | None]:
        """Cached result, or the (possibly shared) job computing it."""
        k = key(pieces)
        if not recompute and (hit := self.cached(k)):
            return hit, None
        rank = RANK[priority]
        with self._cv:
            job = self.jobs.get(k)
            if priority == "draft":
                self._supersede(session, keep=k)
            if job and job.status in ("queued", "running"):
                job.sessions.add(session)
                if priority == "draft":
                    job.draft_of.add(session)
                if rank < job.rank and job.status == "queued":
                    job.rank = rank
                    job.seq = next(self._seq)
                    heapq.heappush(self._heap, (rank, job.seq, k))
                    self._cv.notify_all()
                return None, job
            if rank < RANK["backfill"]:
                mine = [j for j in self.jobs.values() if session in j.sessions and j.status == "queued"]
                if len(mine) >= MAX_PENDING_PER_SESSION:
                    raise TooManyJobs(session)
            job = Job(k, normalise(pieces), rank, {session}, estimate_calls(pieces), seq=next(self._seq))
            if priority == "draft":
                job.draft_of.add(session)
            self.jobs[k] = job
            heapq.heappush(self._heap, (rank, job.seq, k))
            self._cv.notify_all()
            return None, job

    def _supersede(self, session: str, keep: str):
        """Drop queued draft jobs of this session for an older selection (if nobody else needs them)."""
        for j in self.jobs.values():
            if j.key != keep and j.status == "queued" and session in j.draft_of:
                j.draft_of.discard(session)
                j.sessions.discard(session)
                if not j.sessions:
                    j.status = "dropped"
                    j.finished_at = time.time()

    def status(self, k: str) -> dict | None:
        with self._cv:
            job = self.jobs.get(k)
            if job is None:
                return None
            ahead = self._ahead(job)
            remaining = max(job.calls_total - job.calls_done, 0)
            per_call = config.VALHALLA_GAP_S + CALL_S
            out = {
                "key": k,
                "status": job.status,
                "callsDone": job.calls_done,
                "callsTotal": job.calls_total,
                "queuePosition": len(ahead) if job.status == "queued" else 0,
                "pendingCalls": sum(max(j.calls_total - j.calls_done, 0) for j in ahead) + remaining,
            }
            out["etaS"] = round(out["pendingCalls"] * per_call)
            if job.message:
                out["message"] = job.message
            return out

    def _ahead(self, job: Job) -> list[Job]:
        if job.status != "queued":
            return []
        return [
            j
            for j in self.jobs.values()
            if j.status == "running" or (j.status == "queued" and (j.rank, j.seq) < (job.rank, job.seq))
        ]

    def wait(self, k: str, timeout: float) -> dict | None:
        end = time.time() + timeout
        with self._cv:
            while (j := self.jobs.get(k)) and j.status in ("queued", "running") and time.time() < end:
                self._cv.wait(end - time.time())
        return self.cached(k)

    # worker --------------------------------------------------------------------
    def _next(self) -> Job | None:
        while self._heap:
            _rank, seq, k = heapq.heappop(self._heap)
            j = self.jobs.get(k)
            if j and j.status == "queued" and j.seq == seq:
                j.status = "running"
                return j
        return None

    def _loop(self):
        while True:
            with self._cv:
                self._gc()
                job = self._next()
                while job is None and not self._stop:
                    self._cv.wait(30)
                    self._gc()
                    job = self._next()
                if self._stop or job is None:
                    return
            self.run(job)

    def run(self, job: Job):
        def tick():
            with self._cv:
                job.calls_done = min(job.calls_done + CALLS_PER_CATEGORY, job.calls_total)

        try:
            result = compute(job.pieces, self.router, progress=tick)
            stored = cache.put(result, self.cache_dir)
            status, msg = ("done", None) if stored else ("error", "Výpočet objížďky se nezdařil (chyba směrovače).")
            if not stored:
                with self._cv:
                    self._errors[job.key] = result
        except Exception as e:  # never let one closure kill the worker
            log.exception("detour job %s failed", job.key)
            status, msg = "error", f"Výpočet objížďky se nezdařil: {type(e).__name__}"
        with self._cv:
            job.status, job.message, job.finished_at = status, msg, time.time()
            job.calls_done = job.calls_total
            self._cv.notify_all()

    def error_result(self, k: str) -> dict | None:
        """Last uncached result with error statuses (shown once, never persisted)."""
        with self._cv:
            return self._errors.get(k)

    def _gc(self):
        now = time.time()
        for k in [k for k, j in self.jobs.items() if j.finished_at and now - j.finished_at > KEEP_FINISHED_S]:
            del self.jobs[k]
            self._errors.pop(k, None)
