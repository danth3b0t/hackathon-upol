"""Weekday base run: network snapshot, demand, duaIterate.py (Gawron) on meso-LTM, hourly edge results.

  data/work/sim/base/            net.net.xml (snapshot the closure runs use), edges.json, demand/, dua/ (last iteration
                                 kept), routes/ (final routes by departure hour), weights.xml.gz, run.json (report)
  public/data/traffic/base.json  browser contract (PLAN.md, H → I)
"""
import gzip
import hashlib
import json
import os
import re
import shutil
import statistics
import subprocess
import sys
import tempfile
import time
import xml.etree.ElementTree as ET
from importlib.metadata import version
from pathlib import Path

import sumolib

from network.build import digest

from . import BIN, SEED, TELEPORT_S, TOOLS
from . import demand as demand_mod

HOURS = list(range(24))
MAX_ITERATIONS = 50
CONVERGENCE = {"iterations": 10, "maxRelStd": 0.01}  # duaIterate's own check: rel. std of mean trip duration
AGGREGATION_S = 900  # duaIterate edge-cost interval, also the closure runs' routing weights


def edge_table(net, geojson):
    """Edge ids, names and free speeds in network.geojson order; refuses a geojson from a different network build."""
    features = json.loads(geojson.read_text())["features"]
    ids = [f["properties"]["id"] for f in features]
    edges = {e.getID(): e for e in sumolib.net.readNet(str(net)).getEdges()}
    if set(ids) != edges.keys():
        raise RuntimeError(f"{geojson.name} and {net.name} list different edges ({len(set(ids) - edges.keys())} only "
                           f"in the geojson, {len(edges.keys() - set(ids))} only in the net); is the network being "
                           "rebuilt? Rerun when python -m network has finished.")
    return {"ids": ids, "names": [f["properties"].get("name") for f in features],
            "freeSpeed": [round(edges[i].getSpeed() * 3.6, 1) for i in ids],
            "passenger": [edges[i].allows("passenger") for i in ids]}


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def dua(net, trips, taz, d, max_iterations=MAX_ITERATIONS):
    """duaIterate.py in d with the engine configuration of simulate.MESO; stops at convergence or max_iterations."""
    if d.exists():
        shutil.rmtree(d)
    d.mkdir(parents=True)
    (d / "hourly.add.xml").write_text('<additional>\n    <edgeData id="hourly" file="hourly.xml" period="3600" '
                                      'excludeEmpty="true"/>\n</additional>\n')
    cmd = [sys.executable, TOOLS / "assign" / "duaIterate.py", "-n", net.resolve(), "-t", trips.resolve(),
           "-l", max_iterations, "--max-convergence-deviation", CONVERGENCE["maxRelStd"],
           "--convergence-iterations", CONVERGENCE["iterations"], "-a", AGGREGATION_S,
           "--mesosim", "--meso-junctioncontrol", "--time-to-teleport", TELEPORT_S,
           "--additional", (d / "hourly.add.xml").resolve(), "--disable-summary", "--clean-alt",
           # contraction hierarchies per 15-min weight period: deterministic and ~8x faster than A* here (threaded
           # duarouter is not reproducible); costs are those of the departure interval, not time-dependent en route
           "--routing-algorithm", "CH"]
    if taz:
        cmd += ["--districts", taz.resolve()]
    # sumo-- / duarouter-- pass-through must come last
    cmd += ["sumo--meso-ltm", "true", "sumo--seed", SEED, "sumo--statistic-output", "stats.xml",
            "duarouter--seed", SEED]
    # duaIterate tees its stdout into stdout.log; unbuffered so the progress lines arrive as they happen
    with tempfile.TemporaryFile("w+") as err, subprocess.Popen(
            [str(c) for c in cmd], cwd=d, stdout=subprocess.PIPE, stderr=err, text=True,
            env={**os.environ, "PYTHONUNBUFFERED": "1"}) as p:
        progress(p.stdout, max_iterations)
        if p.wait():
            err.seek(0)
            raise RuntimeError(f"duaIterate.py failed (see {d / 'dua.log'}):\n{err.read()[-3000:]}")
    return iterations(d)


def progress(lines, max_iterations):
    """Echo duaIterate's step, phase and convergence lines as one-line progress messages."""
    step, deviation, t0 = "?", "", time.perf_counter()

    def say(msg):
        print(f"[{time.perf_counter() - t0:6.0f} s] step {step}/{max_iterations - 1}: {msg}", flush=True)

    for line in lines:
        if m := re.match(r"> Executing step (\d+)", line):
            step = m[1]
        elif line.startswith(">> Running router"):
            say("routing")
        elif line.startswith(">> Running simulation"):
            say("simulating")
        elif m := re.match(r"< relative travel time deviation in the last (\d+) steps: ([\d.]+)", line):
            deviation = (f", rel. deviation of mean trip time over the last {m[1]} steps {float(m[2]):.4f} (stops "
                         f"below {CONVERGENCE['maxRelStd']} over {CONVERGENCE['iterations']})")
        elif m := re.match(r"< Step \d+ ended \(duration: (\d+):(\d\d):([\d.]+)\)", line):
            say(f"done in {int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]):.0f} s{deviation}")
            deviation = ""


def iterations(d):
    """Per DUA step: mean trip duration (as duaIterate computes it) and wall time; the last step's directory."""
    steps = sorted(p for p in d.iterdir() if p.is_dir() and p.name.isdigit())
    if not steps:
        raise RuntimeError(f"no DUA iteration in {d}")
    log = (d / "stdout.log").read_text()
    wall = {int(s): int(h) * 3600 + int(m) * 60 + float(sec) for s, h, m, sec in
            re.findall(r"< Step (\d+) ended \(duration: (\d+):(\d\d):([\d.]+)\)", log)}
    out = []
    for p in steps:
        durations = [float(t.get("duration")) for _, t in ET.iterparse(p / f"tripinfo_{p.name}.xml")
                     if t.tag == "tripinfo"]
        out.append({"step": int(p.name), "meanTripS": round(statistics.fmean(durations), 2),
                    "arrived": len(durations), "wallS": round(wall.get(int(p.name), float("nan")), 1)})
    return out, steps[-1]


def rel_std(values, n=CONVERGENCE["iterations"]):
    """Population standard deviation over mean of the last n values (sumolib Statistics.relStdDev)."""
    last = values[-n:]
    return statistics.pstdev(last) / statistics.fmean(last)


def split_routes(routes, d):
    """Final DUA routes -> d/vtypes.xml and d/hHH.rou.xml per departure hour (sorted as duarouter wrote them)."""
    if d.exists():
        shutil.rmtree(d)
    d.mkdir(parents=True)
    vtypes, files, depth = [], {}, 0
    with gzip.open(routes) as f:
        for event, el in ET.iterparse(f, ("start", "end")):
            if event == "start":
                depth += 1
                continue
            depth -= 1
            if depth != 1:
                continue
            if el.tag == "vType":
                vtypes.append(ET.tostring(el, encoding="unicode").strip())
            elif el.tag == "vehicle":
                h = int(float(el.get("depart")) // 3600)
                if h not in files:
                    files[h] = open(d / f"h{h:02d}.rou.xml", "w")
                    files[h].write("<routes>\n")
                files[h].write("    " + ET.tostring(el, encoding="unicode").strip() + "\n")
            el.clear()
    for f in files.values():
        f.write("</routes>\n")
        f.close()
    (d / "vtypes.xml").write_text("<routes>\n" + "".join(f"    {v}\n" for v in vtypes) + "</routes>\n")
    return sorted(files)


def hourly(path, ids, hours):
    """edgeData with period 3600 -> per edge and hour: flow (vehicles entering or departing on the edge),
    mean speed km/h and travel time s (None if SUMO omits that measure); per hour vehicle-hours."""
    col = {h: i for i, h in enumerate(hours)}
    row = {e: i for i, e in enumerate(ids)}
    flow = [[0] * len(hours) for _ in ids]
    speed = [[None] * len(hours) for _ in ids]
    tt = [[None] * len(hours) for _ in ids]
    veh_s = [0.0] * len(hours)
    for _, el in ET.iterparse(path):
        if el.tag != "interval":
            continue
        h = int(float(el.get("begin")) // 3600)
        if h in col:
            j = col[h]
            for e in el.iter("edge"):
                i = row.get(e.get("id"))
                sampled = float(e.get("sampledSeconds", 0))
                if i is None:
                    continue
                flow[i][j] = int(e.get("entered", 0)) + int(e.get("departed", 0))
                veh_s[j] += sampled
                if sampled > 0 and "speed" in e.attrib:
                    speed[i][j] = round(float(e.get("speed")) * 3.6, 1)
                # A stopped vehicle can contribute time and a measured zero speed but no traversal.
                if sampled > 0 and "traveltime" in e.attrib:
                    tt[i][j] = float(e.attrib["traveltime"])
        el.clear()
    return flow, speed, tt, [round(v / 3600, 1) for v in veh_s]


def stats(path):
    s = ET.parse(path).getroot()
    v = s.find("vehicles").attrib
    return {"loaded": int(v["loaded"]), "inserted": int(v["inserted"]), "running": int(v["running"]),
            "waiting": int(v["waiting"]), "arrived": int(s.find("vehicleTripStatistics").get("count")),
            "teleports": {k: int(x) for k, x in s.find("teleports").attrib.items()},
            "endS": float(s.find("performance").get("end"))}


def contract(meta, edges, flow, speed, veh_hours, trips, unfinished):
    return {"meta": meta, "edges": edges["ids"], "flow": flow, "speed": speed, "freeSpeed": edges["freeSpeed"],
            "kpi": {"vehHours": veh_hours, "trips": trips, "unfinished": unfinished}}


def build(net, geojson, d, out, demand_dir, max_iterations=MAX_ITERATIONS, placeholder_trips=demand_mod.TRIPS):
    """Full base run into d; writes out (base.json) and d/run.json and returns the report."""
    t0 = time.perf_counter()
    d.mkdir(parents=True, exist_ok=True)
    snap = d / "net.net.xml"
    shutil.copyfile(net, snap)
    edges = edge_table(snap, geojson)
    (d / "edges.json").write_text(json.dumps(edges, ensure_ascii=False, separators=(",", ":")))

    found = demand_mod.prior(demand_dir)
    if found:
        trips, taz = found
        summary = {"kind": "prior", "trips": sum(1 for _, el in ET.iterparse(trips) if el.tag == "trip"),
                   "source": str(trips)}
    else:
        trips, taz = d / "demand" / "trips.xml", None
        summary = demand_mod.placeholder(snap, trips, total=placeholder_trips)
    t_demand = time.perf_counter() - t0

    settings = {"engine": "sumo --mesosim --meso-ltm --meso-junction-control", "seed": SEED,
                "timeToTeleportS": TELEPORT_S, "routeChoice": "duaIterate.py Gawron (defaults a 0.5, beta 0.9), duarouter CH",
                "aggregationS": AGGREGATION_S, "maxIterations": max_iterations, "convergence": CONVERGENCE}
    run_id = hashlib.sha256(json.dumps({"net": digest(snap), "demand": sha256(trips),
                                        "taz": sha256(taz) if taz else None, "settings": settings},
                                       sort_keys=True).encode()).hexdigest()[:12]

    its, last = dua(snap, trips, taz, d / "dua", max_iterations)
    for p in sorted(p for p in (d / "dua").iterdir() if p.is_dir() and p.name.isdigit() and p != last):
        shutil.rmtree(p)  # 1-2 GB of intermediate iterations; their statistics are in run.json
    means = [i["meanTripS"] for i in its]
    rel = rel_std(means) if len(means) >= CONVERGENCE["iterations"] else None

    hours_split = split_routes(next(last.glob("*.rou.xml.gz")), d / "routes")
    shutil.copyfile(next(last.glob("dump_*.xml.gz")), d / "weights.xml.gz")
    st = stats(last / "stats.xml")
    flow, speed, _, veh_hours = hourly(last / "hourly.xml", edges["ids"], HOURS)
    meta = {"sumo": version("eclipse-sumo"), "model": "meso-ltm DUA", "demand": summary["kind"],
            "calibrated": False, "hours": HOURS, "runId": run_id, "netSha256": digest(snap)}
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(contract(meta, edges, flow, speed, veh_hours, st["loaded"],
                                       st["loaded"] - st["arrived"]), separators=(",", ":")) + "\n")
    report = {"meta": meta, "settings": settings, "demand": summary, "demandS": round(t_demand, 1),
              "iterations": its, "converged": rel is not None and rel < CONVERGENCE["maxRelStd"],
              "relStdLastIterations": None if rel is None else round(rel, 5), "final": st,
              "drained": st["running"] == 0 and st["waiting"] == 0, "routeHours": hours_split,
              "runtimeS": round(time.perf_counter() - t0, 1)}
    (d / "run.json").write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n")
    return report


def load(d):
    """The base a closure run needs: run.json and edges.json of a finished base run."""
    run_file = d / "run.json"
    if not run_file.exists():
        raise FileNotFoundError(f"{run_file} missing: run `python -m simulate base` first")
    report = json.loads(run_file.read_text())
    edges = json.loads((d / "edges.json").read_text())
    edges["index"] = {e: i for i, e in enumerate(edges["ids"])}
    # runId describes the DUA *inputs*, not its final outputs. Hash the immutable
    # snapshot once on load (restart after replacing it), never in the POST path.
    paths = [d / name for name in ("net.net.xml", "edges.json", "weights.xml.gz", "routes/vtypes.xml")]
    paths += sorted((d / "routes").glob("h??.rou.xml"))
    sources = {str(path.relative_to(d)): path for path in paths}
    sources.update(sumo=BIN / "sumo", duarouter=BIN / "duarouter")
    artifacts = {}
    for name, path in sources.items():
        with path.open("rb") as f:
            artifacts[name] = hashlib.file_digest(f, "sha256").hexdigest()
    identity = hashlib.sha256(json.dumps([report["meta"], report["settings"], artifacts],
                                         sort_keys=True).encode()).hexdigest()
    return {"dir": d.resolve(), "report": report, "edges": edges, "runId": report["meta"]["runId"],
            "artifactsId": identity}
