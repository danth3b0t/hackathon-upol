"""Single isolated measurement on the aaf7bb610496 inputs. Run this file with PYTHONPATH pointing
at the pipeline version to measure. Alternate versions, with a fresh invocation for each repeat.
Never connects to an existing API: copies immutable runner inputs and binds an ephemeral loopback port.
"""
import argparse
import hashlib
import json
import resource
import shutil
import tempfile
import threading
import time
from pathlib import Path
from urllib.request import Request, urlopen

from simulate import base, serve


def cpu_seconds():
    return sum(u.ru_utime + u.ru_stime for who in (resource.RUSAGE_SELF, resource.RUSAGE_CHILDREN)
               for u in [resource.getrusage(who)])


def measure(url, body):
    def call(target, data=None):
        with urlopen(Request(target, data=data, headers={"Content-Type": "application/json"}), timeout=10) as r:
            return json.load(r)

    start, cpu = time.monotonic(), cpu_seconds()
    job = call(url, json.dumps(body).encode())
    while True:
        state = call(f"{url}/{job['id']}")
        if state["status"] == "done":
            break
        if state["status"] == "error" or time.monotonic() - start > 180:
            raise RuntimeError(state)
        time.sleep(0.02)
    wall, cpu = time.monotonic() - start, cpu_seconds() - cpu
    for field in ("status", "progress", "cached", "id"):
        del state[field]
    for field in ("runtimeS", "simulationS", "timings"):
        state["report"].pop(field, None)
    digest = hashlib.sha256(json.dumps(state, sort_keys=True).encode()).hexdigest()
    return dict(wall=round(wall, 5), cpu=round(cpu, 5), cached=job["cached"], semanticSha256=digest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-dir", required=True, type=Path)
    parser.add_argument("--scratch-parent", required=True, type=Path)
    parser.add_argument("--boundaries", action="store_true")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(dir=args.scratch_parent) as tmp:
        root = Path(tmp).resolve()
        snap = root / "base"
        shutil.copytree(args.base_dir / "routes", snap / "routes")
        for name in ("net.net.xml", "edges.json", "weights.xml.gz", "run.json"):
            shutil.copyfile(args.base_dir / name, snap / name)
        t = time.monotonic()
        service = serve.Service(base.load(snap), cache=root / "cache")
        print(json.dumps(dict(startupS=round(time.monotonic() - t, 3))), flush=True)
        with serve.server(service, port=0) as http:
            threading.Thread(target=http.serve_forever, daemon=True).start()
            url = f"http://127.0.0.1:{http.server_port}/api/scenario"
            a, b = ["4258713#0"], ["271738752#1", "86860545"]
            cases = [("first", a, [6, 9]), ("different", b, [6, 9])]
            if args.boundaries:
                cases += [("early", a, [0, 1]), ("late", a, [23, 24])]
            cases += [("exact", b, [6, 9])] * 10
            try:
                for case, closed, window in cases:
                    print(json.dumps(dict(case=case, **measure(url, dict(closed=closed, window=window)))), flush=True)
            finally:
                http.shutdown()


if __name__ == "__main__":
    main()
