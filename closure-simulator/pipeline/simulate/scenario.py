"""Closure run on the base routes ("first day": drivers keep their DUA routes and detour only when they meet the
closure) and its paired base run with identical vehicles, settings and seed. Deltas are closure minus paired base.

Vehicles departing from one hour before the window to its end are simulated until one hour after the window.
Vehicles departing during the window on a route through a closed edge get their detour before the run: one
multi-threaded duarouter call from their origin on the base DUA travel times, the closed edges made impassable
(routing them one by one inside the simulation took minutes for a large closure). Those that depart on a closed
edge, or have no way round the closure, are not inserted (unfinished). Vehicles already under way when the window
opens meet a hard closingReroute (only authority vehicles allowed, compliance 1) active for the window, placed on
every edge their route uses before its first closed edge.

The paired base run gets the same route files, travel times and rerouting settings, only no rerouter: a closure
that no vehicle meets gives a delta of exactly zero. Trips that are not inserted add no time, so delta.vehHours
alone can read as a saving; report states why: departOnClosed and noDetour (vehicles not inserted), teleports per
leg, closedEdgeFlow (closure run) and exposure (paired base run), both veh/h per closed edge and window hour.
"""
import errno
import gzip
import hashlib
import json
import os
import pty
import re
import subprocess
import tempfile
import threading
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from pathlib import Path
from xml.sax.saxutils import quoteattr

from . import BIN, MESO, SEED, WORK
from .base import AGGREGATION_S, contract, hourly, stats

WARMUP_H = 1
DRAIN_H = 1
TOP = 20
CACHE = WORK / "cache"
ROUTING_THREADS = min(8, os.cpu_count() or 1)
IMPASSABLE_S = 1_000_000


# Bump on semantic changes to preparation, simulation, reduction or stored formats.
CACHE_VERSION = 3
ENGINE_TIMEOUT_S = 1800


def namespace(base):
    settings = [CACHE_VERSION, base["artifactsId"], MESO, SEED, AGGREGATION_S, ROUTING_THREADS,
                WARMUP_H, DRAIN_H, IMPASSABLE_S, TOP]
    return hashlib.sha256(json.dumps(settings).encode()).hexdigest()


class Invalid(ValueError):
    """A request the API answers with HTTP 400; the message is shown to the planner (Czech)."""


def key(closed, window, run_id):
    payload = {"closed": sorted(set(closed)), "window": list(window), "base": run_id}
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()[:16]


def validate(body, base):
    """Request body -> (sorted unique closed edges, (from, to)); raises Invalid with a Czech message."""
    if not isinstance(body, dict):
        raise Invalid("Požadavek musí být objekt JSON s poli closed a window.")
    closed = body.get("closed")
    if not isinstance(closed, list) or not all(isinstance(e, str) for e in closed):
        raise Invalid("Pole closed musí být seznam ID úseků.")
    if not closed:
        raise Invalid("Není vybrán žádný uzavřený úsek.")
    index, passenger = base["edges"]["index"], base["edges"]["passenger"]
    unknown = sorted({e for e in closed if e not in index})
    if unknown:
        raise Invalid(f"Neznámý úsek: {', '.join(unknown[:5])}.")
    no_cars = sorted({e for e in closed if not passenger[index[e]]})
    if no_cars:
        raise Invalid(f"Úsek není určen pro auta: {', '.join(no_cars[:5])}.")
    window = body.get("window")
    if (not isinstance(window, list) or len(window) != 2 or not all(type(h) is int for h in window)
            or not 0 <= window[0] < window[1] <= 24):
        raise Invalid("Neplatné časové okno: zadejte celé hodiny [od, do] v rozsahu 0–24, začátek před koncem.")
    return sorted(set(closed)), (window[0], window[1])


def weights(base, window, cache):
    """Split the immutable DUA weights once in this semantic cache namespace."""
    d = cache / "weights"
    if not d.is_dir():
        with tempfile.TemporaryDirectory(dir=cache) as stage:
            tmp = Path(stage) / "weights"
            tmp.mkdir()
            edge = re.compile(r'<edge id="([^"]*)".*? traveltime="([^"]*)"')
            begin = re.compile(r'<interval begin="([\d.]+)" end="([\d.]+)"')
            files, out = {}, None
            with ExitStack() as stack, gzip.open(base["dir"] / "weights.xml.gz", "rt") as f:
                for line in f:
                    if m := edge.search(line):
                        out.write(f'<edge id="{m[1]}" traveltime="{m[2]}"/>\n')
                    elif m := begin.search(line):
                        h = int(float(m[1]) // 3600)
                        if h not in files:
                            files[h] = stack.enter_context(open(tmp / f"h{h:02d}.xml", "w"))
                            files[h].write("<meandata>\n")
                        out = files[h]
                        out.write(f'<interval id="base" begin="{m[1]}" end="{m[2]}">\n')
                    elif "</interval>" in line:
                        out.write("</interval>\n")
                for f in files.values():
                    f.write("</meandata>\n")
            try:
                tmp.rename(d)
            except OSError as e:
                if e.errno not in (errno.EEXIST, errno.ENOTEMPTY) or not d.is_dir():
                    raise  # another runner may have already published a complete split
    a, b = window
    return [f for h in range(max(0, a - WARMUP_H), b + DRAIN_H) if (f := d / f"h{h:02d}.xml").exists()]


def detours(base, closed, window, trips, d, weight_files):
    """{vehicle id: edges} for the (id, depart, from edge, to edge) trips, routed round the closed edges by duarouter:
    base travel times, the closed edges impassable from the start of the window to the end of the run. A trip with
    no way round keeps a closed edge in its route (or is missing)."""
    a, b = window
    with open(d / "detour.trips.xml", "w") as out:
        out.write("<routes>\n")
        for vid, depart, origin, dest in trips:
            out.write(f'    <trip id={quoteattr(vid)} depart="{depart}" from={quoteattr(origin)} to={quoteattr(dest)}/>\n')
        out.write("</routes>\n")
    edges = "".join(f'        <edge id={quoteattr(e)} traveltime="{IMPASSABLE_S}"/>\n' for e in closed)
    with open(d / "closed.weights.xml", "w") as out:
        out.write("<meandata>\n")
        for t in range(a * 3600, (b + DRAIN_H) * 3600, AGGREGATION_S):
            out.write(f'    <interval id="closed" begin="{t}" end="{t + AGGREGATION_S}">\n{edges}    </interval>\n')
        out.write("</meandata>\n")
    cmd = [BIN / "duarouter", "-n", base["dir"] / "net.net.xml",
           "-r", f"{base['dir'] / 'routes' / 'vtypes.xml'},{d / 'detour.trips.xml'}",
           "--weight-files", ",".join(map(str, [*weight_files, d / "closed.weights.xml"])),  # the last wins
           "--routing-threads", ROUTING_THREADS, "--seed", SEED, "--ignore-errors", "--no-warnings", "--no-step-log",
           "-o", d / "detour.rou.xml", "--alternatives-output", "NUL"]
    p = subprocess.run([str(c) for c in cmd], cwd=d, capture_output=True, text=True, timeout=ENGINE_TIMEOUT_S)
    if p.returncode:
        raise RuntimeError(f"duarouter failed in {d}: {(p.stderr or p.stdout)[-2000:]}")
    return {v.get("id"): v.find("route").get("edges").split()
            for v in ET.parse(d / "detour.rou.xml").getroot().iter("vehicle")}


def prepare(base, base_routes, closed, window, d, weight_files):
    """Prepare closure inputs and count all departures, including dropped and stranded vehicles. The closure keeps
    the paired run's route files (one per departure hour); only files with a changed vehicle are rewritten, because
    SUMO's insertion differs between one merged file and the same vehicles split over several."""
    a, b = window
    closed_set = set(closed)
    files, trips, triggers, dropped = [], [], set(closed), set()
    for path in base_routes[1:]:
        vehicles = list(ET.parse(path).getroot().iter("vehicle"))
        files.append((path, vehicles))
        for v in vehicles:
            edges = v.find("route").get("edges").split()
            hit = next((i for i, e in enumerate(edges) if e in closed_set), None)
            if hit is None:
                continue
            if float(v.get("depart")) < a * 3600:
                triggers.update(edges[:hit])  # under way when the window opens: rerouted in the simulation
            elif hit == 0:
                dropped.add(v.get("id"))
            else:
                trips.append((v.get("id"), v.get("depart"), edges[0], edges[-1]))
    found = detours(base, closed, window, trips, d, weight_files) if trips else {}
    asked, stranded, routes = {t[0] for t in trips}, set(), [base_routes[0]]
    for path, vehicles in files:
        if not any(v.get("id") in dropped or v.get("id") in asked for v in vehicles):
            routes.append(path)
            continue
        routes.append(d / f"closure-{path.name}")
        with open(routes[-1], "w") as out:
            out.write("<routes>\n")
            for v in vehicles:
                vid = v.get("id")
                if vid in dropped:
                    continue
                if vid in asked:
                    new = found.get(vid)
                    if new is None or closed_set.intersection(new):
                        stranded.add(vid)
                        continue
                    v.find("route").set("edges", " ".join(new))
                out.write("    " + ET.tostring(v, encoding="unicode").strip() + "\n")
            out.write("</routes>\n")
    closings = "".join(f'            <closingReroute id={quoteattr(e)} allow="authority"/>\n' for e in closed)
    (d / "closure.add.xml").write_text(
        "<additional>\n"
        f'    <rerouter id="closure" edges={quoteattr(" ".join(sorted(triggers)))}>\n'
        f'        <interval begin="{a * 3600}" end="{b * 3600}">\n{closings}        </interval>\n'
        "    </rerouter>\n</additional>\n")
    return routes, sum(len(v) for _, v in files), sorted(dropped), sorted(stranded)


def simulate(base, d, route_files, additional, window, on_time, weight_files):
    """Start one meso run in d; on_time(sim seconds) is called as the step log advances."""
    d.mkdir(parents=True, exist_ok=True)
    a, b = window
    begin = max(0, a - WARMUP_H) * 3600
    (d / "edges.add.xml").write_text(f'<additional>\n    <edgeData id="hourly" file="hourly.xml" period="3600" '
                                     f'begin="{begin}" excludeEmpty="true"/>\n</additional>\n')
    cmd = [BIN / "sumo", "-n", base["dir"] / "net.net.xml", "-r", ",".join(map(str, route_files)),
           "-a", ",".join(map(str, [*additional, d / "edges.add.xml"])), *MESO,
           "--begin", begin, "--end", (b + DRAIN_H) * 3600,
           # both legs, though only the closure's rerouter asks for a detour: any other difference shows as a delta
           "--weight-files", ",".join(map(str, weight_files)), "--device.rerouting.mode", 8,
           "--tripinfo-output", "tripinfo.xml",
           "--tripinfo-output.write-unfinished", "--statistic-output", "stats.xml",
           "--step-log.period", 20,  # sumo flushes the log every ~4 kB: short periods keep progress moving
           "--no-warnings", "--log", "sumo.log"]
    # a pseudo-terminal, not a pipe: into a pipe sumo holds the step log back until it exits
    master, slave = pty.openpty()
    try:
        p = subprocess.Popen([str(c) for c in cmd], cwd=d, stdout=slave, stderr=slave)
    except OSError:
        os.close(master)
        raise
    finally:
        os.close(slave)

    def follow():
        tail = b""
        while True:
            try:
                chunk = os.read(master, 256)
            except OSError:  # EIO: the simulation closed its end
                break
            if not chunk:
                break
            tail = (tail + chunk)[-512:]
            steps = re.findall(rb"Step #(\d+)\.\d\d", tail)  # whole numbers only: a chunk can end mid-number
            if steps:
                on_time(float(steps[-1]))
        os.close(master)

    t = threading.Thread(target=follow, daemon=True)
    t.start()
    try:
        p.wait(timeout=ENGINE_TIMEOUT_S)
    except subprocess.TimeoutExpired:
        p.kill()
        p.wait(timeout=10)
        raise
    finally:
        t.join(timeout=10)
    if p.returncode:
        raise RuntimeError(f"sumo failed in {d}: {(d / 'sumo.log').read_text()[-2000:]}")


def trip_hours(path):
    """Vehicle-hours of every vehicle in tripinfo (unfinished ones up to the end of the run), arrived count."""
    total, arrived = 0.0, 0
    for _, el in ET.iterparse(path):
        if el.tag == "tripinfo":
            total += float(el.get("duration")) + float(el.get("departDelay", 0))
            arrived += float(el.get("arrival")) >= 0
            el.clear()
    return total / 3600, arrived


def affected(base, flow, base_flow, tt, base_tt):
    """Edges ranked by |mean change in veh/h over the window|, with the change in flow-weighted travel time."""
    ids, names = base["edges"]["ids"], base["edges"]["names"]
    rows = []
    for i, (f, g) in enumerate(zip(flow, base_flow)):
        d_flow = (sum(f) - sum(g)) / len(f)
        if round(d_flow) == 0:
            continue

        def mean_tt(times, counts):
            pairs = [(x, c) for x, c in zip(times, counts) if x is not None and c > 0]
            return sum(x * c for x, c in pairs) / sum(c for _, c in pairs) if pairs else None

        t1, t0 = mean_tt(tt[i], f), mean_tt(base_tt[i], g)
        rows.append({"edge": ids[i], "name": names[i], "dFlow": round(d_flow),
                     "dDelayS": None if t1 is None or t0 is None else round(t1 - t0, 1)})
    rows.sort(key=lambda r: (-abs(r["dFlow"]), r["edge"]))
    return rows[:TOP]


def run(base, closed, window, progress=lambda x: None, work=None, cache=None):
    """Simulate in private scratch; only completed reductions survive in the semantic namespace."""
    ns = namespace(base)
    cache = ((cache if cache is not None else base["dir"].parent / "cache") / ns).resolve()
    cache.mkdir(parents=True, exist_ok=True)
    if work is not None:
        work.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=work or cache, prefix="run-") as scratch:
        return _run(base, closed, window, progress, Path(scratch), cache, key(closed, window, ns))


def _run(base, closed, window, progress, d, cache, sid):
    t0 = time.perf_counter()
    a, b = window
    hours = list(range(a, b))
    ids = base["edges"]["ids"]
    pair = cache / f"control-{a:02d}-{b:02d}.json"
    p = json.loads(pair.read_bytes()) if pair.is_file() else None
    first_hour = max(0, a - WARMUP_H)
    routes_dir = base["dir"] / "routes"
    base_routes = [routes_dir / "vtypes.xml", *(f for h in range(first_hour, b)
                   if (f := routes_dir / f"h{h:02d}.rou.xml").exists())]
    begin, end = first_hour * 3600, (b + DRAIN_H) * 3600
    clock = {"closure": begin} if p is not None else {"closure": begin, "base": begin}
    lock = threading.Lock()

    def leg(name, routes, additional, weight_files):
        def on_time(t):
            with lock:
                clock[name] = max(clock[name], min(t, end))
                progress(0.05 + 0.9 * sum(c - begin for c in clock.values()) / (len(clock) * (end - begin)))
        start = time.perf_counter()
        simulate(base, d / name, routes, additional, window, on_time, weight_files)
        return round(time.perf_counter() - start, 3)

    # On a miss the control can load the net and start advancing while we find
    # detours; the executor reaps it even on failure.
    progress(0.05)
    weight_files = weights(base, window, cache)
    with ThreadPoolExecutor(max_workers=1) as pool:
        control = pool.submit(leg, "base", base_routes, [], weight_files) if p is None else None
        closure_routes, n, dropped, stranded = prepare(base, base_routes, closed, window, d, weight_files)
        prepared = time.perf_counter()
        closure_s = leg("closure", closure_routes, [d / "closure.add.xml"], weight_files)
        control_s = control.result() if control is not None else None
    simulated = time.perf_counter()

    def reduce(name):
        path = d / name
        flow, speed, tt, veh_hours = hourly(path / "hourly.xml", ids, hours)
        total_h, arrived = trip_hours(path / "tripinfo.xml")
        row = {"flow": flow, "tt": tt, "totalH": total_h, "unfinished": n - arrived,
               "teleports": stats(path / "stats.xml")["teleports"]["total"]}
        if name == "closure":
            row.update(speed=speed, vehHours=veh_hours)
        return row

    c = reduce("closure")
    if control is not None:
        p = reduce("base")
    meta = {**base["report"]["meta"], "hours": hours}
    out = contract(meta, base["edges"], c["flow"], c["speed"], c["vehHours"], n, c["unfinished"])
    index = base["edges"]["index"]
    out.update({
        "id": sid, "closed": closed, "window": [a, b],
        "delta": {"vehHours": round(c["totalH"] - p["totalH"], 1), "unfinished": c["unfinished"] - p["unfinished"],
                  "affected": affected(base, c["flow"], p["flow"], c["tt"], p["tt"]),
                  "flow": [[x - y for x, y in zip(f, g)] for f, g in zip(c["flow"], p["flow"])]},
        "report": {"vehicles": n, "departOnClosed": len(dropped), "noDetour": len(stranded),
                   "closedEdgeFlow": {e: c["flow"][index[e]] for e in closed},
                   "exposure": {e: p["flow"][index[e]] for e in closed},
                   "teleports": {"closure": c["teleports"], "base": p["teleports"]},
                   "simulationS": round(simulated - t0, 1)}})
    if control is not None:
        atomic_json(pair, p)
    done = time.perf_counter()
    out["report"].update(runtimeS=round(done - t0, 1),
                         timings={"prepareS": round(prepared - t0, 3), "closureSumoS": closure_s,
                                  "controlSumoS": control_s, "reduceAndPairStoreS": round(done - simulated, 3)})
    progress(1.0)
    return out


def cached(sid, cache=CACHE):
    f = cache / f"{sid}.json"
    return json.loads(f.read_text()) if f.exists() else None


def store(result, cache=CACHE):
    cache.mkdir(parents=True, exist_ok=True)
    atomic_json(cache / f"{result['id']}.json", result)


def atomic_json(path, value):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode())
            f.close()
            tmp.replace(path)
        finally:
            tmp.unlink(missing_ok=True)
