"""Load on a detour route: `simulate snap` (apps/sim/CONTRACT.md §5) against a closure's impact result."""

import asyncio
import hashlib
import json
import logging
import os
import tempfile
from pathlib import Path

from .errors import ApiError
from .schemas import BusiestStreet, DetourLoad, DetourLoadQuery, SnappedEdge

log = logging.getLogger(__name__)
TIMEOUT_S = 30.0


class Snapper:
    def __init__(self, sim_dir: Path, slots: int = 2, max_cached: int = 2000):
        self.sim_dir = sim_dir
        self.slots = asyncio.Semaphore(slots)
        self.cache: dict[str, DetourLoad] = {}
        self.max_cached = max_cached

    def command(self, spec_path: Path) -> list[str]:
        return ["uv", "run", "python", "-m", "simulate", "snap", "--coords", str(spec_path)]

    async def load(self, result: dict, query: DetourLoadQuery) -> DetourLoad:
        if result.get("kind") != "closure":
            raise ApiError(422, "not_closure_run", "Zatížení objížďky lze spočítat jen pro dopad uzavírky.")
        spec: dict = {
            "day_type": result["meta"]["dayType"],
            "coords": query.coords,
            "result_key": result["key"],  # the engine's own key (namespaced cache)
        }
        if query.hours is not None:
            spec["hours"] = query.hours
        cache_key = hashlib.sha256(json.dumps(spec, sort_keys=True).encode()).hexdigest()
        if cache_key in self.cache:
            return self.cache[cache_key]
        async with self.slots:
            out = await self._run(spec)
        load = DetourLoad(
            matched_share=out["matched_share"],
            edges=[SnappedEdge(**e) for e in out["edges"]],
            busiest_street=BusiestStreet(
                name=out["max_delta_flow"]["name"],
                edge=out["max_delta_flow"]["edge"],
                hour=out["max_delta_flow"]["hour"],
                d_flow=out["max_delta_flow"]["value"],
            )
            if out.get("max_delta_flow")
            else None,
        )
        if len(self.cache) >= self.max_cached:
            self.cache.pop(next(iter(self.cache)))
        self.cache[cache_key] = load
        return load

    async def _run(self, spec: dict) -> dict:
        with tempfile.TemporaryDirectory(prefix="snap-") as tmp:
            path = Path(tmp) / "coords.json"
            path.write_text(json.dumps(spec))
            proc = await asyncio.create_subprocess_exec(
                *self.command(path),
                cwd=self.sim_dir,
                stdin=asyncio.subprocess.DEVNULL,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                env={k: v for k, v in os.environ.items() if k != "VIRTUAL_ENV"},
            )
            try:
                stdout, stderr = await asyncio.wait_for(proc.communicate(), TIMEOUT_S)
            except TimeoutError:
                proc.kill()
                await proc.wait()
                raise ApiError(504, "snap_timeout", "Zatížení objížďky se nepodařilo spočítat včas.") from None
        lines = [line for line in stdout.decode(errors="replace").splitlines() if line.strip()]
        try:
            out = json.loads(lines[-1]) if lines else {}
        except ValueError:
            out = {}
        if proc.returncode != 0 or out.get("event") == "error" or "matched_share" not in out:
            log.warning("snap exited %s: %s %s", proc.returncode, out, stderr.decode(errors="replace")[-1000:])
            if out.get("code") == "invalid_spec":
                raise ApiError(422, "invalid_route", out.get("message") or "Neplatná trasa objížďky.")
            raise ApiError(502, "snap_failed", "Zatížení objížďky se nepodařilo spočítat.")
        return out
