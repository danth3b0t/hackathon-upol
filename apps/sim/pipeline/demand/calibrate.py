"""Cheap demand-factor trials on the final DUA routes (research 05 §1D "what calibration would help").

A trial scales the weekday base's final routes per trip kind (internal / inbound / outbound / through, from the
vehicles' fromTaz/toTaz): factor f keeps floor(f) copies of every vehicle plus one more with probability f - floor(f)
(seeded); copies get a new id "<id>c<k>" and a departure jittered by up to JITTER_S within the same hour. One meso-LTM
day run follows on the vehicles' DUA routes (about 45 s): added demand meets congestion (queues, spillback, teleports)
but does not change route. Rerouting every vehicle en route made a trial take 7 min, so it is left to the DUA rebuild
of the chosen set (python -m demand.calibrate rebuild), which is what gets published.

Scored on the development counters of python -m evaluate geh (06-20 h, cars-adjusted GEH < 5): the fit is in-sample
for those counters and must be published as such.

  uv run python -m demand.calibrate trials --factors 1,1,1,1 2,1.5,1,0.5 ... [--jobs 8]
  uv run python -m demand.calibrate rebuild --factors I,IN,OUT,TH --out-dir data/work/sim/base-wd-cal
"""
import argparse
import gzip
import json
import math
import random
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from network import ROOT  # noqa: F401 - SUMO tools on sys.path
from simulate import BIN, MESO

from . import WORK

KINDS = ("internal", "inbound", "outbound", "through")
JITTER_S = 120
SEED = 42
BASE = WORK.parent / "sim" / "base"
TRIALS = WORK.parent / "sim" / "calib"


def zone_kinds(zones=WORK / "zones.json"):
    return {z: v["kind"] for z, v in json.loads(zones.read_text())["zones"].items()}


def trip_kind(kinds, o, d):
    a, b = kinds[o] == "internal", kinds[d] == "internal"
    return "internal" if a and b else "inbound" if b else "outbound" if a else "through"


def copies(f, rng):
    whole = math.floor(f)
    return whole + (rng.random() < f - whole)


def scale_file(src, dst, factors, kinds, rng, hour):
    """One departure-hour route file scaled per kind; returns {kind: vehicles written}."""
    out, n = [], dict.fromkeys(KINDS, 0)
    lo, hi = hour * 3600, hour * 3600 + 3599.99
    for v in ET.parse(src).getroot().iter("vehicle"):
        k = trip_kind(kinds, v.get("fromTaz"), v.get("toTaz"))
        depart = float(v.get("depart"))
        for c in range(copies(factors[k], rng)):
            if c:
                v = ET.fromstring(ET.tostring(v))
                v.set("id", f"{v.get('id').split('c')[0]}c{c}")
                v.set("depart", f"{min(hi, max(lo, depart + rng.uniform(-JITTER_S, JITTER_S))):.2f}")
            out.append((float(v.get("depart")), ET.tostring(v, encoding="unicode").strip()))
            n[k] += 1
    out.sort(key=lambda x: x[0])
    dst.write_text("<routes>\n" + "".join(f"    {x}\n" for _, x in out) + "</routes>\n")
    return n


def scale_routes(src, dst, factors, seed=SEED):
    """All hour files of a base's routes/ scaled into dst; returns the vehicle counts per kind."""
    dst.mkdir(parents=True, exist_ok=True)
    kinds, rng, total = zone_kinds(), random.Random(seed), dict.fromkeys(KINDS, 0)
    for h in range(24):
        for k, x in scale_file(src / f"h{h:02d}.rou.xml", dst / f"h{h:02d}.rou.xml", factors, kinds, rng, h).items():
            total[k] += x
    return total


def label(factors):
    return "-".join(f"{factors[k]:g}" for k in KINDS)


def trial(factors, base=BASE, root=TRIALS):
    """Scale, simulate one day with rerouting, score; returns the trial record (cached in its directory)."""
    from evaluate.__main__ import (
        score_flow,  # evaluate imports compare_counts; keep demand importable alone
    )
    d = root / label(factors)
    done = d / "trial.json"
    if done.exists():
        return json.loads(done.read_text())
    t0 = time.perf_counter()
    vehicles = scale_routes(base / "routes", d / "routes", factors)
    (d / "hourly.add.xml").write_text('<additional>\n    <edgeData id="hourly" file="hourly.xml" period="3600" '
                                      'excludeEmpty="true"/>\n</additional>\n')
    routes = ",".join([str(base / "routes" / "vtypes.xml")] + [str(d / "routes" / f"h{h:02d}.rou.xml")
                                                                for h in range(24)])
    cmd = [BIN / "sumo", "-n", base / "net.net.xml", "-r", routes, "-a", d / "hourly.add.xml", *MESO,
           "--statistic-output", d / "stats.xml", "--no-step-log", "true", "--duration-log.statistics", "true",
           "--no-warnings", "true", "--end", 30 * 3600]
    with open(d / "sumo.log", "w") as log:
        subprocess.run([str(c) for c in cmd], cwd=d, stdout=log, stderr=subprocess.STDOUT, check=True)
    edges = json.loads((base / "edges.json").read_text())["ids"]
    from simulate.base import hourly, stats
    flow = hourly(d / "hourly.xml", edges, list(range(24)))[0]
    record = {"factors": factors, "vehicles": vehicles, "final": stats(d / "stats.xml"),
              "wallS": round(time.perf_counter() - t0, 1), **score_flow(dict(zip(edges, flow, strict=True)))}
    done.write_text(json.dumps(record, indent=1) + "\n")
    with gzip.open(d / "flow.json.gz", "wt") as f:  # edge -> [24] veh/h, for counter-level checks (validation)
        json.dump(dict(zip(edges, flow, strict=True)), f, separators=(",", ":"))
    for p in (d / "routes").iterdir():
        p.unlink()
    (d / "hourly.xml").unlink()
    return record


def parse_factors(s):
    return dict(zip(KINDS, map(float, s.split(",")), strict=True))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["trials"])
    ap.add_argument("--factors", nargs="+", type=parse_factors, required=True, help="internal,inbound,outbound,through")
    ap.add_argument("--jobs", type=int, default=6)
    ap.add_argument("--root", type=Path, default=TRIALS, help="trial directory (results are cached per factor set)")
    a = ap.parse_args(argv)
    with ThreadPoolExecutor(a.jobs) as pool:
        for r in pool.map(lambda f: trial(f, root=a.root.resolve()), a.factors):
            h = r["headline"]
            print(f"{label(r['factors']):18s} lt5 car {h['car']['lt5Pct']:5.1f}  raw {h['raw']['lt5Pct']:5.1f}  "
                  f"median {h['car']['medianGeh']:6.2f}  vol {h['raw']['volumeRatio']:.3f}  "
                  f"rsd gw {r['rsdDaily']['gateway']['medianRatio']} int {r['rsdDaily']['interior']['medianRatio']}  "
                  f"teleports {r['final']['teleports']['total']}  end {r['final']['endS'] / 3600:.1f} h  "
                  f"{r['wallS']} s", flush=True)


if __name__ == "__main__":
    sys.exit(main())
