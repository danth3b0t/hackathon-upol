import asyncio
import json
import sys

import pytest

from planner_api.runner import RunError, SubprocessRunner

SCRIPT = r"""
import json, sys, time, pathlib
spec = json.load(open(sys.argv[sys.argv.index("--spec") + 1]))
sys.stderr.write("x" * 200_000)
mode = spec["mode"]
print(json.dumps({"event": "progress", "stage": "prepare", "progress": 0.1}), flush=True)
if mode == "sleep":
    time.sleep(60)
if mode == "error":
    print(json.dumps({"event": "error", "code": "invalid_spec", "message": "Neznámý úsek: 1#0."}), flush=True)
    sys.exit(2)
out = pathlib.Path(spec["out"])
out.write_text('{"key": "k"}')
print(json.dumps({"event": "done", "key": "k", "path": str(out), "cached": True}), flush=True)
"""


class ScriptRunner(SubprocessRunner):
    def command(self, spec_path):
        return [sys.executable, "-c", SCRIPT, "--spec", str(spec_path)]


def run(runner, spec, out):
    progress = []
    cached = asyncio.run(runner.run("k", spec, out, lambda s, p: progress.append((s, p))))
    return cached, progress


def test_done_error_and_cancel(tmp_path):
    runner = ScriptRunner(tmp_path, term_grace_s=1.0)
    out = tmp_path / "res" / "k.json"
    cached, progress = run(runner, {"mode": "ok", "out": str(tmp_path / "engine.json")}, out)
    assert cached and progress == [("prepare", 0.1)] and json.loads(out.read_text()) == {"key": "k"}

    with pytest.raises(RunError, match="Neznámý úsek"):
        run(runner, {"mode": "error"}, tmp_path / "e.json")

    async def cancel():
        task = asyncio.ensure_future(runner.run("k", {"mode": "sleep"}, tmp_path / "s.json", lambda s, p: None))
        await asyncio.sleep(1.0)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await asyncio.wait_for(task, 5)

    asyncio.run(cancel())
    assert not (tmp_path / "s.json").exists()
