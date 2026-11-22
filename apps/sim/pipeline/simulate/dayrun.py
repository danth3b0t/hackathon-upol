"""Day-run engine (apps/sim/CONTRACT.md): one full-day meso run per (day type, set of active closures).

A day-run with a subject closure is paired with the day state of its background closures (the control): identical
vehicles, travel times and seed. The control is prepared from the day type's base routes (vehicles meeting a
background closure detour or are not inserted); the subject run starts from the control's prepared routes and only
re-routes the vehicles that meet the subject, so a subject nobody uses gives a delta of exactly zero.

All closings of a run sit in ONE rerouter with one interval per distinct activity period: under
--device.rerouting.mode 8 SUMO ignores the closings of other rerouters.

Cache (per namespace = base snapshot + engine settings + CACHE_VERSION):
  <key>.json        result (day state or closure run), published atomically, last
  day-<key>/        a day state's prepared route files (changed hours only, gzipped) and its per-vehicle hours
  tmp/run-*         scratch, removed on exit or cancel; leftovers older than 2 h are swept
"""
import fcntl
import gzip
import hashlib
import json
import math
import os
import pty
import re
import shutil
import subprocess
import tempfile
import threading
import time
import uuid
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from xml.sax.saxutils import quoteattr

from . import BIN, MESO, SEED, WORK
from . import base as base_mod
from .base import AGGREGATION_S, contract, hourly, stats
from .scenario import Invalid, affected, atomic_json
from .scenario import weights as split_weights

# Bump on semantic changes to preparation, simulation, reduction or stored formats.
CACHE_VERSION = 6
DAY_S = 86400
DRAIN_H = 1
END_S = DAY_S + DRAIN_H * 3600
HOURS = list(range(24))
IMPASSABLE_S = 1_000_000
ROUTING_THREADS = 4
TOP = 20
TOP_STREETS = 10
ENGINE_TIMEOUT_S = 1800
STALE_S = 2 * 3600
LOST_VEH_H_SHARE = 0.10
EXTRA_TELEPORT_SHARE = 0.01
DAY_TYPES = {"wd": "pracovní den", "sat": "sobotu", "sun": "neděli"}
# Signals switched off at night (programme "off" via a WAUT), as Olomouc does; the guessed actuated programmes
# otherwise cycle all night with no demand (mvp-research/09-night-congestion.md).
NIGHT_SIGNALS_OFF = (23, 5)


class MissingBase(Exception):
    """No base snapshot for the day type; the message is shown to the planner (Czech)."""


# --- children (cancel) ---------------------------------------------------------------------------------------------

_children, _children_lock = set(), threading.Lock()


def _spawn(cmd, **kw):
    p = subprocess.Popen([str(c) for c in cmd], **kw)
    with _children_lock:
        _children.add(p)
    return p


def _reap(p):
    with _children_lock:
        _children.discard(p)


def terminate_children():
    """Stop every running sumo/duarouter of this process (signal handler of the CLI)."""
    with _children_lock:
        procs = list(_children)
    for p in procs:
        if p.poll() is None:
            p.terminate()
    deadline = time.monotonic() + 5
    for p in procs:
        try:
            p.wait(timeout=max(0.1, deadline - time.monotonic()))
        except subprocess.TimeoutExpired:
            p.kill()


# --- spec ----------------------------------------------------------------------------------------------------------

def base_dir(root, day_type):
    for d in [root / f"base-{day_type}", *([root / "base"] if day_type == "wd" else [])]:
        if (d / "run.json").is_file():
            return d
    raise MissingBase(f"Základní model pro {DAY_TYPES[day_type]} zatím není k dispozici.")


def day_type(spec):
    if not isinstance(spec, dict):
        raise Invalid("Specifikace musí být objekt JSON s poli day_type, subject a background.")
    dt = spec.get("day_type")
    if dt not in DAY_TYPES:
        raise Invalid(f"Neznámý typ dne: {dt!r}. Povolené hodnoty: wd, sat, sun.")
    return dt


def _closure(c, edges, label):
    if not isinstance(c, dict):
        raise Invalid(f"Uzavírka ({label}) musí být objekt s poli edges a window.")
    ids = c.get("edges")
    if not isinstance(ids, list) or not ids or not all(isinstance(e, str) for e in ids):
        raise Invalid(f"Pole edges ({label}) musí být neprázdný seznam ID úseků.")
    index, passenger = edges["index"], edges["passenger"]
    unknown = sorted({e for e in ids if e not in index})
    if unknown:
        raise Invalid(f"Neznámý úsek: {', '.join(unknown[:5])} ({label}).")
    no_cars = sorted({e for e in ids if not passenger[index[e]]})
    if no_cars:
        raise Invalid(f"Úsek není určen pro auta: {', '.join(no_cars[:5])} ({label}).")
    w = c.get("window")
    if (not isinstance(w, list) or len(w) != 2 or not all(type(x) is int for x in w)
            or not 0 <= w[0] < w[1] <= DAY_S):
        raise Invalid(f"Neplatné časové okno ({label}): zadejte [od, do] v sekundách dne 0–86400, začátek před "
                      "koncem; noční okno rozdělte na dva dny.")
    cid = c.get("id")
    if cid is not None and not isinstance(cid, str):
        raise Invalid(f"Pole id ({label}) musí být text.")
    return {"id": cid, "edges": sorted(set(ids)), "window": [w[0], w[1]]}


def validate(spec, base):
    """-> (subject closure or None, background closures); raises Invalid with a Czech message."""
    background = spec.get("background", [])
    if not isinstance(background, list):
        raise Invalid("Pole background musí být seznam uzavírek.")
    bg = [_closure(c, base["edges"], f"souběžná uzavírka {i + 1}") for i, c in enumerate(background)]
    subject = spec.get("subject")
    return (None if subject is None else _closure(subject, base["edges"], "posuzovaná uzavírka")), bg


def window_hours(c):
    a, b = c["window"]
    return list(range(a // 3600, math.ceil(b / 3600)))


def namespace(base):
    settings = ["dayrun", CACHE_VERSION, base["artifactsId"], MESO, SEED, AGGREGATION_S, ROUTING_THREADS,
                DRAIN_H, IMPASSABLE_S, TOP, TOP_STREETS, NIGHT_SIGNALS_OFF]
    return hashlib.sha256(json.dumps(settings).encode()).hexdigest()


def key(ns, subject, background):
    norm = sorted([c["edges"], c["window"]] for c in background)
    payload = {"ns": ns, "subject": None if subject is None else [subject["edges"], subject["window"]],
               "background": norm}
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()[:16]


def periods(closures):
    """Distinct activity periods: [(begin s, end s, sorted closed edges)], adjacent equal sets merged; a period
    ending at midnight runs on to the end of the drain."""
    cuts = sorted({t for c in closures for t in c["window"]})
    out = []
    for a, b in zip(cuts, cuts[1:]):
        active = sorted({e for c in closures if c["window"][0] <= a and b <= c["window"][1] for e in c["edges"]})
        if not active:
            continue
        if out and out[-1][1] == a and out[-1][2] == active:
            out[-1] = (out[-1][0], b, active)
        else:
            out.append((a, b, active))
    return [(a, END_S if b == DAY_S else b, e) for a, b, e in out]


def _active(closures, t):
    return {e for c in closures if c["window"][0] <= t < c["window"][1] for e in c["edges"]}


# --- preparation ---------------------------------------------------------------------------------------------------

def load_routes(paths):
    """[(path, [vehicle elements])] for hour route files (plain or gzipped)."""
    out = []
    for p in paths:
        with (gzip.open(p) if p.suffix == ".gz" else open(p, "rb")) as f:
            out.append((Path(p), list(ET.parse(f).getroot().iter("vehicle"))))
    return out


def detours(base, trips, closures, d, weight_files):
    """{vehicle id: edges} routed by one duarouter call; every closure impassable during its activity periods
    (15-min resolution, rounded outwards)."""
    with open(d / "detour.trips.xml", "w") as out:
        out.write("<routes>\n")
        for vid, depart, origin, dest in trips:
            out.write(f'    <trip id={quoteattr(vid)} depart="{depart}" from={quoteattr(origin)} to={quoteattr(dest)}/>\n')
        out.write("</routes>\n")
    with open(d / "closed.weights.xml", "w") as out:
        out.write("<meandata>\n")
        for a, b, edges in periods(closures):
            body = "".join(f'        <edge id={quoteattr(e)} traveltime="{IMPASSABLE_S}"/>\n' for e in edges)
            for t in range(a // AGGREGATION_S * AGGREGATION_S, b, AGGREGATION_S):
                out.write(f'    <interval id="closed" begin="{t}" end="{t + AGGREGATION_S}">\n{body}    </interval>\n')
        out.write("</meandata>\n")
    cmd = [BIN / "duarouter", "-n", base["dir"] / "net.net.xml",
           "-r", f"{base['dir'] / 'routes' / 'vtypes.xml'},{d / 'detour.trips.xml'}",
           "--weight-files", ",".join(map(str, [*weight_files, d / "closed.weights.xml"])),  # the last wins
           "--routing-threads", ROUTING_THREADS, "--seed", SEED, "--ignore-errors", "--no-warnings", "--no-step-log",
           "-o", d / "detour.rou.xml", "--alternatives-output", "NUL"]
    p = _spawn(cmd, cwd=d, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        log, _ = p.communicate(timeout=ENGINE_TIMEOUT_S)
    except subprocess.TimeoutExpired:
        p.kill()
        p.wait()
        raise
    finally:
        _reap(p)
    if p.returncode:
        raise RuntimeError(f"duarouter failed in {d}: {(log or '')[-2000:]}")
    return {v.get("id"): v.find("route").get("edges").split()
            for v in ET.parse(d / "detour.rou.xml").getroot().iter("vehicle")}


def prepare(base, files, targets, closures, d, tag, weight_files):
    """Vehicles departing while a target closure on their route is active get a detour round every active closure;
    departing on it -> dropped; no way round -> stranded. Only hour files with a changed vehicle are rewritten (as
    d/<tag>-<name>): SUMO's insertion differs between merged and split files. Writes d/<tag>.add.xml (the single
    rerouter) when there are closures. -> (files, additional, dropped ids, stranded ids)."""
    trips, dropped = [], set()
    for _, vehicles in files:
        for v in vehicles:
            t = float(v.get("depart"))
            active = _active(targets, t)
            if not active:
                continue
            edges = v.find("route").get("edges").split()
            hit = next((i for i, e in enumerate(edges) if e in active), None)
            if hit == 0:
                dropped.add(v.get("id"))
            elif hit is not None:
                trips.append((v.get("id"), v.get("depart"), edges[0], edges[-1]))
    found = detours(base, trips, closures, d, weight_files) if trips else {}
    asked, stranded, out = {t[0] for t in trips}, set(), []
    for path, vehicles in files:
        if not any(v.get("id") in dropped or v.get("id") in asked for v in vehicles):
            out.append((path, vehicles))
            continue
        kept = []
        for v in vehicles:
            vid = v.get("id")
            if vid in dropped:
                continue
            if vid in asked:
                new = found.get(vid)
                if new is None or _active(closures, float(v.get("depart"))).intersection(new):
                    stranded.add(vid)
                    continue
                v = ET.fromstring(ET.tostring(v))  # the control keeps its own element
                v.find("route").set("edges", " ".join(new))
            kept.append(v)
        name = path.name[:-3] if path.suffix == ".gz" else path.name
        target = d / f"{tag}-{name}"
        with open(target, "w") as f:
            f.write("<routes>\n")
            for v in kept:
                f.write("    " + ET.tostring(v, encoding="unicode").strip() + "\n")
            f.write("</routes>\n")
        out.append((target, kept))
    additional = []
    if closures:
        # en route when a closure opens: rerouted by the rerouter on the edges before their first closed edge
        triggers = {e for c in closures for e in c["edges"]}
        for _, vehicles in out:
            for v in vehicles:
                t = float(v.get("depart"))
                edges = v.find("route").get("edges").split()
                for c in closures:
                    if t < c["window"][1]:
                        closed = set(c["edges"])
                        hit = next((i for i, e in enumerate(edges) if e in closed), None)
                        if hit:
                            triggers.update(edges[:hit])
        intervals = "".join(
            f'        <interval begin="{a}" end="{b}">\n'
            + "".join(f'            <closingReroute id={quoteattr(e)} allow="authority"/>\n' for e in edges)
            + "        </interval>\n" for a, b, edges in periods(closures))
        add = d / f"{tag}.add.xml"
        add.write_text("<additional>\n"
                       f'    <rerouter id="closures" edges={quoteattr(" ".join(sorted(triggers)))}>\n'
                       f"{intervals}    </rerouter>\n</additional>\n")
        additional.append(add)
    return out, additional, dropped, stranded


# --- simulation ----------------------------------------------------------------------------------------------------

def night_signals(net, d):
    """d/night.add.xml: every traffic light runs programme "off" from NIGHT_SIGNALS_OFF[0] to [1] o'clock (and through
    the drain), its own programme "0" otherwise; None for a network without traffic lights."""
    with open(net, encoding="utf-8") as f:
        tls = sorted(set(re.findall(r'<tlLogic id="([^"]+)"', f.read())))
    if not tls:
        return None
    off, on = NIGHT_SIGNALS_OFF
    path = d / "night.add.xml"
    path.write_text("<additional>\n"
                    '    <WAUT id="night" refTime="0" startProg="0">\n'
                    '        <wautSwitch time="0" to="off"/>\n'
                    f'        <wautSwitch time="{on * 3600}" to="0"/>\n'
                    f'        <wautSwitch time="{off * 3600}" to="off"/>\n'
                    "    </WAUT>\n"
                    + "".join(f'    <wautJunction wautID="night" junctionID={quoteattr(t)}/>\n' for t in tls)
                    + "</additional>\n")
    return path


def simulate(base, d, route_files, additional, weight_files, on_time):
    """One full-day meso run in d; on_time(sim seconds) as the step log advances."""
    d.mkdir(parents=True, exist_ok=True)
    (d / "edges.add.xml").write_text(f'<additional>\n    <edgeData id="hourly" file="hourly.xml" period="3600" '
                                     f'begin="0" end="{DAY_S}" excludeEmpty="true"/>\n</additional>\n')
    night = night_signals(base["dir"] / "net.net.xml", d)
    additional = [*additional, *([night] if night else [])]
    cmd = [BIN / "sumo", "-n", base["dir"] / "net.net.xml", "-r", ",".join(map(str, route_files)),
           "-a", ",".join(map(str, [*additional, d / "edges.add.xml"])), *MESO,
           "--begin", 0, "--end", END_S,
           "--weight-files", ",".join(map(str, weight_files)), "--device.rerouting.mode", 8,
           "--tripinfo-output", "tripinfo.xml", "--tripinfo-output.write-unfinished",
           "--statistic-output", "stats.xml", "--step-log.period", 20, "--no-warnings", "--log", "sumo.log"]
    # a pseudo-terminal, not a pipe: into a pipe sumo holds the step log back until it exits
    master, slave = pty.openpty()
    try:
        p = _spawn(cmd, cwd=d, stdout=slave, stderr=slave)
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
            except OSError:
                break
            if not chunk:
                break
            tail = (tail + chunk)[-512:]
            steps = re.findall(rb"Step #(\d+)\.\d\d", tail)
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
        _reap(p)
        t.join(timeout=10)
    if p.returncode:
        log = d / "sumo.log"
        raise RuntimeError(f"sumo failed ({p.returncode}) in {d}: {log.read_text()[-2000:] if log.exists() else ''}")


def reduce(base, d):
    flow, speed, tt, veh_hours = hourly(d / "hourly.xml", base["edges"]["ids"], HOURS)
    secs, arrived = {}, 0
    for _, el in ET.iterparse(d / "tripinfo.xml"):
        if el.tag == "tripinfo":
            if float(el.get("depart")) >= 0:
                secs[el.get("id")] = float(el.get("duration")) + float(el.get("departDelay", 0))
                arrived += float(el.get("arrival")) >= 0
            el.clear()
    return {"flow": flow, "speed": speed, "tt": tt, "vehHours": veh_hours, "secs": secs, "arrived": arrived,
            "teleports": stats(d / "stats.xml")["teleports"]["total"]}


# --- progress ------------------------------------------------------------------------------------------------------

class Progress:
    def __init__(self, emit, interval=0.25):
        self.emit, self.interval, self.lock = emit, interval, threading.Lock()
        self.value, self.last, self.legs = 0.0, 0.0, {}

    def report(self, stage, value, force=False):
        with self.lock:
            value = max(self.value, min(1.0, value))
            now = time.monotonic()
            if not force and (now - self.last < self.interval or value == self.value):
                return
            self.value, self.last = value, now
            self.emit({"event": "progress", "stage": stage, "progress": round(value, 3)})

    def leg(self, name):
        self.legs[name] = 0.0

        def on_time(t):
            with self.lock:
                self.legs[name] = max(self.legs[name], min(t, END_S) / END_S)
                slowest = min(self.legs, key=self.legs.get)
                value = 0.1 + 0.85 * sum(self.legs.values()) / len(self.legs)
            self.report(slowest, value)
        return on_time


# --- cache ---------------------------------------------------------------------------------------------------------

def sweep(cache):
    tmp = cache / "tmp"
    if tmp.is_dir():
        for p in tmp.iterdir():
            try:
                if time.time() - p.stat().st_mtime > STALE_S:
                    shutil.rmtree(p, ignore_errors=True)
            except FileNotFoundError:
                pass


def publish_day(cache, ckey, result, files, base_files, r, scratch):
    """day-<key>/ (changed route files gzipped, per-vehicle seconds, travel times), then <key>.json."""
    target = cache / f"day-{ckey}"
    stage = Path(tempfile.mkdtemp(dir=scratch, prefix="day-"))
    changed = []
    for (path, _), orig in zip(files, base_files):
        if path != orig:
            name = orig.name + ".gz"
            with open(path, "rb") as src, gzip.open(stage / name, "wb", compresslevel=3) as dst:
                shutil.copyfileobj(src, dst)
            changed.append(name)
    with gzip.open(stage / "day.json.gz", "wt", compresslevel=3) as f:
        json.dump({"changed": changed, "secs": r["secs"], "tt": r["tt"], "flow": r["flow"],
                   "teleports": r["teleports"]}, f, separators=(",", ":"))
    shutil.rmtree(target, ignore_errors=True)  # an orphan without its <key>.json (killed between the two renames)
    stage.rename(target)
    atomic_json(cache / f"{ckey}.json", result)


def load_day(cache, ckey, base_files):
    if not (cache / f"{ckey}.json").is_file():
        return None
    d = cache / f"day-{ckey}"
    with gzip.open(d / "day.json.gz", "rt") as f:
        day = json.load(f)
    changed = set(day["changed"])
    day["paths"] = [d / (p.name + ".gz") if p.name + ".gz" in changed else p for p in base_files]
    day["report"] = json.loads((cache / f"{ckey}.json").read_bytes())["report"]
    return day


class FileLock:
    def __init__(self, path):
        self.path = path

    def __enter__(self):
        self.f = open(self.path, "w")
        fcntl.flock(self.f, fcntl.LOCK_EX)
        return self

    def __exit__(self, *exc):
        fcntl.flock(self.f, fcntl.LOCK_UN)
        self.f.close()


# --- results -------------------------------------------------------------------------------------------------------

def flags(lost, lost_h, delta_h, extra_teleports, exposed):
    """D-16 (the warning replaces the KPI) and D-16b. Teleports count in either direction: when the subject breaks
    up a jam of the control (fewer teleports), the delta is noise just as much as when it causes one."""
    return {"lostTrips": (lost > 0 and lost_h >= LOST_VEH_H_SHARE * abs(delta_h))
            or (extra_teleports != 0 and abs(extra_teleports) >= EXTRA_TELEPORT_SHARE * exposed),
            "noExposure": exposed == 0}


def _described(c):
    return {**c, "hours": window_hours(c)}


def day_result(base, ns, ckey, background, r, n, dropped, stranded, t0):
    meta = {**base["report"]["meta"], "hours": HOURS, "dayType": base["dayType"], "namespace": ns,
            "cacheVersion": CACHE_VERSION, "nightSignalsOff": list(NIGHT_SIGNALS_OFF), "controlKey": None}
    out = {"key": ckey, "kind": "day", **contract(meta, base["edges"], r["flow"], r["speed"], r["vehHours"], n,
                                                 n - r["arrived"]),
           "closures": {"subject": None, "background": [_described(c) for c in background]}}
    out["report"] = {"vehicles": n, "inserted": len(r["secs"]), "departOnClosed": len(dropped),
                     "noDetour": len(stranded), "teleports": {"run": r["teleports"]},
                     "runtimeS": round(time.perf_counter() - t0, 1)}
    return out


def closure_result(base, ns, skey, ckey, subject, background, r, control, n, dropped, stranded, t0, timings):
    """dropped, stranded: counts over all closures of the run."""
    ids, names, index = base["edges"]["ids"], base["edges"]["names"], base["edges"]["index"]
    hours = window_hours(subject)
    meta = {**base["report"]["meta"], "hours": HOURS, "dayType": base["dayType"], "namespace": ns,
            "cacheVersion": CACHE_VERSION, "nightSignalsOff": list(NIGHT_SIGNALS_OFF), "controlKey": ckey}
    out = {"key": skey, "kind": "closure", **contract(meta, base["edges"], r["flow"], r["speed"], r["vehHours"], n,
                                                     n - r["arrived"]),
           "closures": {"subject": _described(subject), "background": [_described(c) for c in background]}}
    cs, rs = control["secs"], r["secs"]
    matched = rs.keys() & cs.keys()
    delta_h = sum(rs[v] - cs[v] for v in matched) / 3600
    lost = cs.keys() - rs.keys()
    lost_h = sum(cs[v] for v in lost) / 3600
    sel = lambda rows: [[row[h] for h in hours] for row in rows]  # noqa: E731
    top = affected(base, sel(r["flow"]), sel(control["flow"]), sel(r["tt"]), sel(control["tt"]))
    by_name = {}
    for i, (f, g) in enumerate(zip(r["flow"], control["flow"])):
        if not names[i]:
            continue
        d = round(sum(f[h] - g[h] for h in hours) / len(hours))
        if d and (names[i] not in by_name or abs(d) > abs(by_name[names[i]]["dFlow"])):
            by_name[names[i]] = {"name": names[i], "edge": ids[i], "dFlow": d}
    streets = sorted(by_name.values(), key=lambda s: (-abs(s["dFlow"]), s["name"]))[:TOP_STREETS]
    exposure = {e: [control["flow"][index[e]][h] for h in hours] for e in subject["edges"]}
    exposed = sum(map(sum, exposure.values()))
    extra = r["teleports"] - control["teleports"]
    out["delta"] = {"vehHours": round(delta_h, 1),
                    "flow": [[x - y for x, y in zip(f, g)] for f, g in zip(r["flow"], control["flow"])],
                    "affected": top, "streets": streets}
    out["report"] = {
        "vehicles": n, "inserted": len(rs), "departOnClosed": dropped, "noDetour": stranded,
        "lost": len(lost), "lostVehH": round(lost_h, 1),
        "teleports": {"run": r["teleports"], "control": control["teleports"], "extra": extra},
        "exposure": {"hours": hours, "byEdge": exposure, "vehicles": exposed},
        "closedEdgeFlow": {e: [r["flow"][index[e]][h] for h in hours] for e in subject["edges"]},
        "flags": flags(len(lost), lost_h, delta_h, extra, exposed),
        "thresholds": {"lostVehHShare": LOST_VEH_H_SHARE, "extraTeleportShare": EXTRA_TELEPORT_SHARE},
        "runtimeS": round(time.perf_counter() - t0, 1), "timings": timings}
    return out


# --- entry ---------------------------------------------------------------------------------------------------------

def load_base(base_root, dt):
    base = base_mod.load(base_dir(base_root, dt))
    base["dayType"] = dt
    return base


def execute(spec, base_root=WORK, cache_root=None, emit=print):
    """Run (or find in the cache) the day-run of spec; emits progress events; returns the done event."""
    t0 = time.perf_counter()
    dt = day_type(spec)
    base = load_base(base_root, dt)
    subject, background = validate(spec, base)
    ns = namespace(base)
    cache = (Path(cache_root) if cache_root is not None else WORK / "cache") / ns
    (cache / "tmp").mkdir(parents=True, exist_ok=True)
    sweep(cache)
    ckey = key(ns, None, background)
    skey = key(ns, subject, background) if subject else None
    target = skey or ckey
    done = {"event": "done", "key": target, "control_key": ckey if subject else None,
            "path": str((cache / f"{target}.json").resolve()), "cached": True}
    if (cache / f"{target}.json").is_file():
        emit(done)
        return done
    done["cached"] = False
    progress = Progress(emit)
    progress.report("prepare", 0.0, force=True)
    routes_dir = base["dir"] / "routes"
    base_files = sorted(routes_dir.glob("h??.rou.xml"))
    vtypes = routes_dir / "vtypes.xml"
    timings = {}
    # named before it exists, so a cancel at any moment finds and removes it
    d = cache / "tmp" / f"run-{os.getpid()}-{uuid.uuid4().hex[:8]}"
    try:
        d.mkdir()
        weight_files = split_weights(base, (0, 24), cache)
        lock = FileLock(cache / f"{ckey}.lock")
        lock.__enter__()
        locked = True
        try:
            with ThreadPoolExecutor(max_workers=1) as pool:
                control = load_day(cache, ckey, base_files)
                future = None
                if control is None:
                    files = load_routes(base_files)
                    n = sum(len(v) for _, v in files)
                    progress.report("prepare", 0.03, force=True)
                    cfiles, cadd, cdrop, cstrand = prepare(base, files, background, background, d, "control",
                                                           weight_files)
                    on_control = progress.leg("control")
                    future = pool.submit(simulate, base, d / "control", [vtypes, *(p for p, _ in cfiles)], cadd,
                                         weight_files, on_control)
                else:
                    if subject is None:  # published while we waited for the lock
                        emit({**done, "cached": True})
                        return {**done, "cached": True}
                    cfiles = load_routes(control["paths"])
                    n = control["report"]["vehicles"]
                timings["controlPrepareS"] = round(time.perf_counter() - t0, 1)
                if subject is not None:
                    sfiles, sadd, sdrop, sstrand = prepare(base, cfiles, [subject], [*background, subject], d,
                                                           "subject", weight_files)
                    # vehicles the control already dropped or stranded are not in cfiles: count them too
                    if control is None:
                        lost_counts = (len(sdrop | cdrop), len(sstrand | cstrand))
                    else:
                        lost_counts = (len(sdrop) + control["report"]["departOnClosed"],
                                       len(sstrand) + control["report"]["noDetour"])
                    timings["prepareS"] = round(time.perf_counter() - t0, 1)
                    on_subject = progress.leg("subject")
                if future is not None:
                    # the subject leg runs here while the control leg runs in the pool
                    if subject is not None:
                        simulate(base, d / "subject", [vtypes, *(p for p, _ in sfiles)], sadd, weight_files,
                                 on_subject)
                    future.result()
                    progress.report("reduce", 0.95, force=True)
                    cr = reduce(base, d / "control")
                    publish_day(cache, ckey, day_result(base, ns, ckey, background, cr, n, cdrop, cstrand, t0),
                                cfiles, base_files, cr, d)
                    control = {"secs": cr["secs"], "flow": cr["flow"], "tt": cr["tt"], "teleports": cr["teleports"]}
                    lock.__exit__()
                    locked = False
                else:
                    lock.__exit__()
                    locked = False
                    simulate(base, d / "subject", [vtypes, *(p for p, _ in sfiles)], sadd, weight_files, on_subject)
        finally:
            if locked:
                lock.__exit__()
        if subject is not None:
            timings["simulationS"] = round(time.perf_counter() - t0, 1)
            progress.report("reduce", 0.97, force=True)
            sr = reduce(base, d / "subject")
            result = closure_result(base, ns, skey, ckey, subject, background, sr, control, n, *lost_counts, t0,
                                    timings)
            atomic_json(cache / f"{skey}.json", result)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    progress.report("reduce", 1.0, force=True)
    emit(done)
    return done
