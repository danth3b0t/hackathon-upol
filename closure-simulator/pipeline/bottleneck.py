"""Milestone 2: SUMO 1.28 mesoscopic LTM bottleneck runs against closed-form point-queue references.

  data/work/bottleneck/<scenario>/   generated SUMO inputs and outputs
  public/data/bottleneck.json        checks, queues and the road placement
  public/data/bottleneck-trips.json  vehicle playback: per vehicle [dt, dx, dt, dx, ...] in 0.5 s and 0.1 m steps

The network is synthetic and straight. For the map, it is laid along a real road (inputs/velkomoravska_route.json,
from fetch_route.py) with the bottleneck starting at bridge 35-147..1; the test is not a model of that road.

Usage: uv run --project pipeline python pipeline/bottleneck.py [--out PATH] [--work DIR]
"""
import argparse
import json
import math
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

import sumo

from replay import WORKS

ROOT = Path(__file__).resolve().parent.parent
ROUTE = Path(__file__).resolve().parent / "inputs" / "velkomoravska_route.json"
FCD_PERIOD = 1.0  # s between recorded vehicle positions
PATH_TOLERANCE = 0.5  # m, largest position error after simplifying a trajectory
BIN = Path(sumo.SUMO_HOME) / "bin"

SPEED = 15.0  # m/s on every edge
VEH = 7.5  # m, default passenger length 5 m + minGap 2.5 m
STEP = 0.5  # s; the 6, 7.5 and 10 s headways are whole multiples
SEED = 42
MESO_EDGE_LENGTH = 98.0  # SUMO default --meso-edgelength

# The reference problem, independent of how the engine is configured.
ARRIVALS = 10.0  # veh/min
ARRIVAL_MIN = 60.0
N = int(ARRIVALS * ARRIVAL_MIN)
SERVICE = 8.0  # veh/min, the bottleneck
EXIT_SERVICE = 6.0  # veh/min, the downstream exit in the spillback test

# Edges: (id, length m, service headway s or None for the default meso headway). An edge with a service headway
# gets its own meso type with tauff = taujf = headway - VEH / SPEED: SUMO's LTM segment releases a vehicle
# tau + lengthWithGap / speed after the previous one (MELSegment::tauWithVehLength, vType tau 1).
# "mid" is the finite storage between the two bottlenecks; "spill_long" makes it long enough never to fill.
SCENARIOS = {
    "bottleneck": [("up", 2000, None), ("bn", 100, 60 / SERVICE), ("down", 1000, None)],
    "spill_finite": [("up", 2000, None), ("bn", 100, 60 / SERVICE), ("mid", 196, None),
                     ("ex", 100, 60 / EXIT_SERVICE), ("down", 500, None)],
    "spill_long": [("up", 2000, None), ("bn", 100, 60 / SERVICE), ("mid", 3000, None),
                   ("ex", 100, 60 / EXIT_SERVICE), ("down", 500, None)],
}


def run(cmd, cwd):
    p = subprocess.run([str(c) for c in cmd], cwd=cwd, capture_output=True, text=True)
    if p.returncode:
        raise RuntimeError(f"{Path(str(cmd[0])).name} failed:\n{p.stdout}\n{p.stderr}")
    return p.stdout + p.stderr


def storage(length):
    """Vehicles an edge can hold: segments by MELoop::numSegmentsFor, each holding floor(segment length / VEH)
    (MESegment::hasSpaceFor admits while occupancy + lengthWithGap <= segment length)."""
    n = max(1, int(math.floor(length / MESO_EDGE_LENGTH + 0.5)))
    return n * max(1, int(math.floor(length / n / VEH + 1e-9)))


def write_inputs(d, edges):
    d.mkdir(parents=True, exist_ok=True)
    x = 0.0
    nodes = ['<node id="n0" x="0" y="0"/>']
    plain, types, meso = [], [f'<type id="road" numLanes="1" speed="{SPEED:g}" priority="1"/>'], []
    for i, (eid, length, headway) in enumerate(edges):
        x += length
        nodes.append(f'<node id="n{i + 1}" x="{x:g}" y="0"/>')
        t = "road" if headway is None else f"svc_{eid}"
        plain.append(f'<edge id="{eid}" from="n{i}" to="n{i + 1}" type="{t}"/>')
        if headway is not None:
            tau = headway - VEH / SPEED
            types.append(f'<type id="{t}" numLanes="1" speed="{SPEED:g}" priority="1"/>')
            meso.append(f'<type id="{t}"><meso tauff="{tau:g}" taujf="{tau:g}"/></type>')
    (d / "net.nod.xml").write_text("<nodes>\n" + "\n".join(nodes) + "\n</nodes>\n")
    (d / "net.edg.xml").write_text("<edges>\n" + "\n".join(plain) + "\n</edges>\n")
    (d / "net.typ.xml").write_text("<types>\n" + "\n".join(types) + "\n</types>\n")
    (d / "meso.add.xml").write_text("<additional>\n" + "\n".join(meso) + "\n</additional>\n")
    (d / "routes.rou.xml").write_text(
        '<routes>\n<vType id="car" speedDev="0" speedFactor="1"/>\n'
        f'<route id="r" edges="{" ".join(e[0] for e in edges)}"/>\n'
        f'<flow id="f" type="car" route="r" begin="0" period="{60 / ARRIVALS:g}" number="{N}"/>\n</routes>\n')
    run([BIN / "netconvert", "-n", "net.nod.xml", "-e", "net.edg.xml", "-t", "net.typ.xml",
         "--no-turnarounds", "-o", "net.net.xml"], d)


def simulate(d):
    args = ["-n", "net.net.xml", "-r", "routes.rou.xml", "-a", "meso.add.xml",
            "--mesosim", "--meso-ltm", "--step-length", f"{STEP:g}", "--seed", str(SEED), "--time-to-teleport", "-1",
            "--no-step-log", "--vehroute-output", "vehroutes.xml", "--vehroute-output.exit-times",
            "--tripinfo-output", "tripinfo.xml",
            # output only: SUMO's queue-aware positions inside segments; exit times are unchanged
            "--meso-interpolate-pos", "--fcd-output", "fcd.xml", "--fcd-output.attributes", "x",
            "--device.fcd.period", f"{FCD_PERIOD:g}"]
    log = run([BIN / "sumo", *args], d)
    if "teleport" in log.lower():
        raise RuntimeError(f"unexpected teleport in {d}:\n{log}")
    exits = {}
    for v in ET.parse(d / "vehroutes.xml").getroot().iter("vehicle"):
        r = v.find("route")
        exits[int(v.get("id").split(".")[1])] = dict(zip(r.get("edges").split(), map(float, r.get("exitTimes").split())))
    depart_delay = max(float(t.get("departDelay")) for t in ET.parse(d / "tripinfo.xml").getroot().iter("tripinfo"))
    return "sumo " + " ".join(args), [exits[i] for i in sorted(exits)], depart_delay, trajectories(d / "fcd.xml")


def trajectories(path):
    """FCD -> per vehicle [(t, x)], x = distance from the start of the straight network."""
    out = {}
    for _, el in ET.iterparse(path):
        if el.tag == "timestep":
            t = float(el.get("time"))
            for v in el:
                out.setdefault(int(v.get("id").split(".")[1]), []).append((t, float(v.get("x"))))
            el.clear()
    return [simplify(out[i]) for i in sorted(out)]


def simplify(points, tol=PATH_TOLERANCE):
    """Douglas-Peucker in (t, x): keep the points whose position error under linear interpolation exceeds tol."""
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        (ta, xa), (tb, xb) = points[a], points[b]
        worst, idx = tol, None
        for i in range(a + 1, b):
            t, x = points[i]
            err = abs(x - (xa + (xb - xa) * (t - ta) / (tb - ta)))
            if err > worst:
                worst, idx = err, i
        if idx is not None:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(points, keep) if k]


def encode(path):
    """[(t s, x m)] -> [dt, dx, ...] in half seconds and decimetres; the first pair is absolute."""
    out, pt, px = [], 0, 0
    for t, x in path:
        ti, xi = round(t * 2), round(x * 10)
        out += [ti - pt, xi - px]
        pt, px = ti, xi
    return out


def haversine(a, b):
    r = 6371008.8
    p1, p2 = math.radians(a[1]), math.radians(b[1])
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[0] - a[0]) / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def place_on_route(length):
    """Route vertices from the point 'up' begins, with metres along the route, so that 'bn' starts where the
    route passes closest to the start of bridge 35-147..1."""
    src = json.loads(ROUTE.read_text())
    coords = src["coordinates"]
    cum = [0.0]
    for a, b in zip(coords, coords[1:]):
        cum.append(cum[-1] + haversine(a, b))
    # closest point on the polyline, by segment, in a local metric frame
    bx, by = WORKS["bridge"]["start"]
    kx = 111320 * math.cos(math.radians(by))
    best = None
    for i, (a, b) in enumerate(zip(coords, coords[1:])):
        ax, ay, dx, dy = (a[0] - bx) * kx, (a[1] - by) * 110540, (b[0] - a[0]) * kx, (b[1] - a[1]) * 110540
        f = min(1.0, max(0.0, -(ax * dx + ay * dy) / ((dx * dx + dy * dy) or 1)))
        dist = math.hypot(ax + f * dx, ay + f * dy)
        if best is None or dist < best[0]:
            best = (dist, cum[i] + f * (cum[i + 1] - cum[i]))
    offset = best[1] - 2000  # 'up' is 2000 m in every scenario
    if offset < 0 or offset + length > cum[-1]:
        raise RuntimeError(f"route too short: {cum[-1]:.0f} m for network {length} m from {offset:.0f} m")

    def at(m):
        i = max(j for j in range(len(cum) - 1) if cum[j] <= m)
        f = (m - cum[i]) / (cum[i + 1] - cum[i])
        return [round(coords[i][k] + f * (coords[i + 1][k] - coords[i][k]), 7) for k in (0, 1)]

    inner = [(c, m - offset) for c, m in zip(coords, cum) if offset < m < offset + length]
    return {"coordinates": [at(offset)] + [c for c, _ in inner] + [at(offset + length)],
            "m": [0] + [round(m, 2) for _, m in inner] + [length],
            "bridgeDistanceM": round(best[0], 1), "attribution": src["attribution"], "source": src["source"],
            "retrieved": src["retrieved"]}


def steps(events):
    """[(t, +1/-1)] -> [[t, level]] change points; simultaneous events are combined."""
    out, level = [], 0
    for t, delta in sorted(events):
        level += delta
        if out and out[-1][0] == t:
            out[-1][1] = level
        else:
            out.append([t, level])
    return out


def queue(arrive, depart):
    """Point queue between virtual arrivals and actual departures, times in s."""
    series = steps([(a, 1) for a in arrive] + [(b, -1) for b in depart])
    peak = max(q for _, q in series)
    return {"series": series, "peak": peak, "clearMin": max(depart) / 60,
            "vehHours": sum(b - a for a, b in zip(arrive, depart)) / 3600}


def fluid(mu):
    """Initially empty point queue: ARRIVALS veh/min for ARRIVAL_MIN, continuous service mu veh/min."""
    peak = (ARRIVALS - mu) * ARRIVAL_MIN
    clear = N / mu
    return {"peak": peak, "clearMin": clear, "vehHours": peak * clear / 2 / 60,
            "series": [[0, 0], [ARRIVAL_MIN * 60, peak], [clear * 60, 0]]}


def tolerance(mu):
    """Discrete vehicles and service against the fluid triangle, plus the engine time step:
    peak, one vehicle; clearance, one service headway and one step;
    waiting, the discrete-minus-fluid area N/2 x (1/mu - 1/lambda) and one step of rounding per vehicle."""
    h_mu, h_lam = 60 / mu, 60 / ARRIVALS
    return {"peak": 1, "clearMin": (h_mu + STEP) / 60, "vehHours": (N / 2 * (h_mu - h_lam) + N * STEP) / 3600}


def check(key, engine, reference, tol, relation="±"):
    ok = engine < reference if relation == "<" else abs(engine - reference) <= tol + 1e-9
    return {"id": key, "engine": engine, "reference": reference, "tolerance": tol, "relation": relation, "ok": ok}


def queue_checks(q, mu):
    ref, tol = fluid(mu), tolerance(mu)
    return [check(k, q[k], ref[k], tol[k]) for k in ("peak", "clearMin", "vehHours")]


def build(work, scenarios=SCENARIOS):
    out = {"sumo": run([BIN / "sumo", "--version"], ROOT).splitlines()[0],
           "setup": {"arrivalsPerMin": ARRIVALS, "arrivalMin": ARRIVAL_MIN, "vehicles": N, "servicePerMin": SERVICE,
                     "exitServicePerMin": EXIT_SERVICE, "stepS": STEP, "speedMs": SPEED, "vehLengthWithGapM": VEH,
                     "seed": SEED, "model": "--mesosim --meso-ltm"},
           "reference": {"bottleneck": fluid(SERVICE), "total": fluid(EXIT_SERVICE)},
           "scenarios": {}}
    out["route"] = place_on_route(max(sum(e[1] for e in edges) for edges in scenarios.values()))
    for name, edges in scenarios.items():
        cmd, exits, depart_delay, paths = simulate_scenario(work / name, edges)
        if len(exits) != N:
            raise RuntimeError(f"{name}: {len(exits)} of {N} vehicles arrived")
        intended = [i * 60 / ARRIVALS for i in range(N)]
        free = {e: exits[0][e] - intended[0] for e, *_ in edges}  # the first vehicle meets nobody

        def through(e):
            """Queue at the exit of edge e; clock in seconds since the first vehicle could pass it."""
            return queue(intended, [x[e] - free[e] for x in exits])

        t0 = free["bn"]

        starts = [sum(e[1] for e in edges[:i]) for i in range(len(edges))]
        res = {"command": cmd, "freeFlowS": free, "maxDepartDelayS": depart_delay, "vehiclesArrived": len(exits),
               "edges": [{"id": e, "startM": s, "lengthM": length, "storage": storage(length),
                          "servicePerMin": None if h is None else 60 / h} for (e, length, h), s in zip(edges, starts)],
               "trips": [encode(p) for p in paths],
               "endS": max(p[-1][0] for p in paths)}
        res["bottleneck"] = through("bn")
        if "ex" not in free:
            res["checks"] = queue_checks(res["bottleneck"], SERVICE)
        else:
            res["total"] = through("ex")
            k = storage(dict((e, length) for e, length, _ in edges)["mid"])
            mid = steps([(x["bn"] - t0, 1) for x in exits] + [(x["mid"] - t0, -1) for x in exits])
            full = next((t for t, o in mid if o >= k), None)
            # discharge of the upper bottleneck from 30 to 60 min, while its queue persists in both runs
            bn_rate = sum(1 for x in exits if 1800 <= x["bn"] - t0 < 3600) / 30
            res["storage"] = {"series": mid, "max": max(o for _, o in mid), "capacity": k,
                              "fullMin": None if full is None else full / 60}
            res["bnRatePerMin"] = bn_rate
            res["checks"] = queue_checks(res["total"], EXIT_SERVICE)
            # storage counts carry one vehicle of granularity and one in service on the exit edge
            slack = 2
            if res["storage"]["max"] >= k:
                net = SERVICE - EXIT_SERVICE
                in_transit = EXIT_SERVICE * (free["ex"] - free["bn"]) / 60  # cross the link before queueing
                res["checks"] += [
                    check("storageMax", res["storage"]["max"], k, 0),
                    # each vehicle of storage count moves the fill time by 1 / (net fill rate)
                    check("fullMin", full / 60, k / net, (slack + in_transit) / net),
                    check("bnRatePerMin", bn_rate, EXIT_SERVICE, 1 / 30),
                    check("upstreamPeak", res["bottleneck"]["peak"], (ARRIVALS - EXIT_SERVICE) * ARRIVAL_MIN - k, slack),
                ]
            else:
                res["checks"] += [check("storageMax", res["storage"]["max"], k, 0, "<"),
                                  check("bnRatePerMin", bn_rate, SERVICE, 1 / 30),
                                  check("upstreamPeak", res["bottleneck"]["peak"], (ARRIVALS - SERVICE) * ARRIVAL_MIN, 1)]
        out["scenarios"][name] = res
    return out


def simulate_scenario(d, edges):
    write_inputs(d, edges)
    return simulate(d)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default=str(ROOT / "public" / "data" / "bottleneck.json"))
    ap.add_argument("--work", default=str(ROOT / "data" / "work" / "bottleneck"))
    a = ap.parse_args(argv)
    result = build(Path(a.work))
    trips = {name: sc.pop("trips") for name, sc in result["scenarios"].items()}
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n")
    out.with_name(out.stem + "-trips.json").write_text(json.dumps(trips, separators=(",", ":")) + "\n")
    print(result["sumo"])
    for name, sc in result["scenarios"].items():
        print(f"{name}  (max depart delay {sc['maxDepartDelayS']:g} s)")
        for c in sc["checks"]:
            print(f"  {c['id']:13} engine {c['engine']:9.3f}  reference {c['reference']:9.3f}  ±{c['tolerance']:.3f}  "
                  f"{'ok' if c['ok'] else 'FAIL'}")
    print(f"wrote {out}")
    if not all(c["ok"] for sc in result["scenarios"].values() for c in sc["checks"]):
        raise SystemExit("a check is outside its tolerance")


if __name__ == "__main__":
    main()
