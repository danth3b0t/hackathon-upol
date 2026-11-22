"""Simulation runners. A run is one child process (its own session, so cancel kills the whole tree)."""

import asyncio
import contextlib
import json
import logging
import os
import signal
import tempfile
from collections.abc import Callable
from pathlib import Path
from typing import Any, Protocol

log = logging.getLogger(__name__)

Progress = Callable[[str | None, float], None]


class RunError(Exception):
    def __init__(self, message: str, code: str = "engine"):
        super().__init__(message)
        self.code = code


class Runner(Protocol):
    async def run(self, key: str, spec: dict, out: Path, on_progress: Progress) -> bool:
        """Compute the run and write its result JSON to `out`; return True on an engine cache hit.

        Raise RunError (Czech message) on failure. Must be cancellable."""
        ...


class SubprocessRunner:
    """`uv run python -m simulate run --spec <file> --progress jsonl` per apps/sim/CONTRACT.md §1–3."""

    def __init__(self, sim_dir: Path, term_grace_s: float = 5.0):
        self.sim_dir = sim_dir
        self.term_grace_s = term_grace_s

    def command(self, spec_path: Path) -> list[str]:
        return ["uv", "run", "python", "-m", "simulate", "run", "--spec", str(spec_path), "--progress", "jsonl"]

    async def run(self, key: str, spec: dict, out: Path, on_progress: Progress) -> bool:
        with tempfile.TemporaryDirectory(prefix=f"run-{key}-") as tmp:
            spec_path = Path(tmp) / "spec.json"
            spec_path.write_text(json.dumps(spec))
            proc = await asyncio.create_subprocess_exec(
                *self.command(spec_path),
                cwd=self.sim_dir,
                stdin=asyncio.subprocess.DEVNULL,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                start_new_session=True,
                # the sim pipeline is its own uv project; don't let our venv leak into it
                env={k: v for k, v in os.environ.items() if k != "VIRTUAL_ENV"},
            )
            try:
                result_path, cached = await self._read(proc, on_progress)
            except asyncio.CancelledError:
                await self.kill(proc)
                raise
            out.parent.mkdir(parents=True, exist_ok=True)
            tmp_out = out.with_suffix(".tmp")
            tmp_out.write_bytes(Path(result_path).read_bytes())
            tmp_out.replace(out)
            return cached

    async def _read(self, proc: asyncio.subprocess.Process, on_progress: Progress) -> tuple[str, bool]:
        assert proc.stdout and proc.stderr
        # drain stderr concurrently so a chatty engine can't fill the pipe and stall
        stderr_task = asyncio.ensure_future(proc.stderr.read())
        result: str | None = None
        cached = False
        error: str | None = None
        async for raw in proc.stdout:
            try:
                ev = json.loads(raw)
            except ValueError:
                continue
            kind = ev.get("event")
            if kind == "progress":
                on_progress(ev.get("stage"), float(ev.get("progress", 0.0)))
            elif kind == "done":
                result, cached = ev.get("path"), bool(ev.get("cached"))
            elif kind == "error":
                error = ev.get("message") or "Simulace selhala."
                error_code = ev.get("code") or "engine"
        code = await proc.wait()
        stderr = (await stderr_task).decode(errors="replace")[-2000:]
        if error or code != 0 or not result:
            log.warning("simulation exited %s: %s", code, stderr)
        if error:
            raise RunError(error, error_code)
        if code != 0 or not result:
            raise RunError(f"Simulace skončila chybou (kód {code}).")
        return result, cached

    async def kill(self, proc: asyncio.subprocess.Process) -> None:
        if proc.returncode is not None:
            return
        try:
            os.killpg(proc.pid, signal.SIGTERM)
        except ProcessLookupError:
            return
        try:
            await asyncio.wait_for(proc.wait(), self.term_grace_s)
        except TimeoutError:
            with contextlib.suppress(ProcessLookupError):
                os.killpg(proc.pid, signal.SIGKILL)
            await proc.wait()


class FakeRunner:
    """Synthetic result for development and tests. Clearly marked as fake in the result."""

    def __init__(self, step_s: float = 0.05, fail_keys: set[str] | None = None):
        self.step_s = step_s
        self.fail_keys = fail_keys or set()
        self.missing_bases: set[str] = set()
        self.started: list[str] = []

    async def run(self, key: str, spec: dict, out: Path, on_progress: Progress) -> bool:
        self.started.append(key)
        for i, stage in enumerate(("prepare", "control", "subject", "reduce")):
            on_progress(stage, i / 4)
            await asyncio.sleep(self.step_s)
        if key in self.fail_keys:
            raise RunError("Simulace selhala (testovací běh).")
        if spec["day_type"] in self.missing_bases:
            raise RunError("Základní model pro tento typ dne zatím není k dispozici.", "missing_base")
        subject = spec.get("subject")
        result: dict[str, Any] = {
            "key": key,
            "kind": "closure" if subject else "day",
            "fake": True,
            "meta": {"calibrated": False, "dayType": spec["day_type"], "hours": list(range(24))},
            "closures": {"subject": subject, "background": spec["background"]},
            "edges": [],
            "flow": [],
            "speed": [],
            "freeSpeed": [],
            "kpi": {"vehHours": [0.0] * 24, "trips": 0, "unfinished": 0},
        }
        report: dict[str, Any] = {
            "vehicles": 0,
            "inserted": 0,
            "departOnClosed": 0,
            "noDetour": 0,
            "teleports": {"run": 0},
        }
        result["report"] = report
        if subject:
            result["delta"] = {
                "vehHours": 40.0,
                "flow": [],
                "affected": [],
                "streets": [{"name": "Švermova", "edge": "1368631674", "dFlow": 140}],
            }
            report.update(
                lost=0,
                lostVehH=0.0,
                teleports={"run": 0, "control": 0, "extra": 0},
                exposure={"hours": [], "byEdge": {}, "vehicles": 100},
                flags={"lostTrips": False, "noExposure": False},
            )
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(result))
        return False
