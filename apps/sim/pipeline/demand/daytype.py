"""Day-type demand and base snapshots: wd (calibrated weekday), sat, sun (+ Czech public holidays).

Every day type starts from the weekday prior (data/work/demand/trips.xml) and scales trips by
  factor = KIND_FACTORS[kind] × R_dt × share_dt(h) / share_wd(h)       (R_wd = 1, share_wd / share_wd = 1)
for the trip's kind (demand.calibrate) and departure hour h. Factor f keeps floor(f) copies plus one with probability
f - floor(f) (seeded); copies get id "<id>c<k>" and a departure jittered within the hour.

KIND_FACTORS: chosen from fixed-route meso trials (python -m demand.calibrate trials, 22 Nov 2026) on development
counters, so the fit is in-sample for those counters: internal ×2 raised cars-adjusted GEH < 5 (06-20 h) from 14.5 %
to 21.9 % with ŘSD gateway sections unchanged (median ratio 1.03) and no teleports; scaling inbound/outbound too
overloaded the gateways (1.22-1.48) or gridlocked (10k+ teleports).

Weekend shares and R: archived Sat / Sun sensor-days of the 41 non-held-out profile sensors (EnCLOD + Invipo), ordinary
weekdays for wd; R = median daily volume relative to the weekday (research 05 §1B row 1, measured 22 Nov 2026 with
mvp-research scratch weekend.py). Uniform OD scaling per hour: the weekend trip-purpose mix is not modelled.

  uv run python -m demand.daytype build wd sat sun     # demand + DUA base per day type (in parallel)
"""
import argparse
import json
import math
import random
import shutil
import sys
import xml.etree.ElementTree as ET
from concurrent.futures import ProcessPoolExecutor

from . import WORK
from .calibrate import KINDS, trip_kind, zone_kinds

SEED = 42
JITTER_S = 120
KIND_FACTORS = {"internal": 2.0, "inbound": 1.0, "outbound": 1.0, "through": 1.0}
SHARES = {  # % of daily sensor volume per local hour 0..23
    "wd": [.47, .36, .34, .38, .73, 2.57, 4.62, 6.50, 6.46, 6.29, 6.17, 6.29, 6.36, 6.55, 7.28, 8.04, 7.52, 6.56, 5.53,
           4.06, 2.84, 1.91, 1.35, .82],
    "sat": [1.25, .94, .79, .70, .80, 1.38, 1.98, 3.14, 5.09, 6.63, 7.25, 7.17, 6.83, 6.76, 6.95, 6.54, 6.48, 6.95,
            6.32, 5.19, 4.01, 2.97, 2.28, 1.61],
    "sun": [1.34, .92, .77, .59, .56, .97, 1.37, 2.27, 3.90, 5.40, 6.39, 7.02, 7.34, 7.23, 7.57, 7.62, 8.07, 7.91,
            7.46, 5.84, 4.26, 2.69, 1.54, .97],
}
RATIO = {"wd": 1.0, "sat": 0.69, "sun": 0.63}
DAY_TYPES = tuple(SHARES)


def hour_factors(dt):
    return [RATIO[dt] * s / w for s, w in zip(SHARES[dt], SHARES["wd"], strict=True)]


def scale_trips(src, dst, dt, kind_factors=KIND_FACTORS, seed=SEED, kinds=None):
    """trips.xml -> day-type trips.xml (sorted by departure); returns trips per kind and per hour."""
    kinds, rng, hf = kinds or zone_kinds(), random.Random(seed), hour_factors(dt)
    out, per_kind, per_hour = [], dict.fromkeys(KINDS, 0), [0] * 24
    for t in ET.parse(src).getroot().iter("trip"):
        k = trip_kind(kinds, t.get("fromTaz"), t.get("toTaz"))
        depart = float(t.get("depart"))
        h = min(23, int(depart // 3600))
        f = kind_factors[k] * hf[h]
        n = math.floor(f) + (rng.random() < f - math.floor(f))
        for c in range(n):
            x = t
            if c:
                x = ET.fromstring(ET.tostring(t))
                x.set("id", f"{t.get('id')}c{c}")
                x.set("depart", f"{min(h * 3600 + 3599.99, max(h * 3600, depart + rng.uniform(-JITTER_S, JITTER_S))):.2f}")
            out.append((float(x.get("depart")), ET.tostring(x, encoding="unicode").strip()))
            per_kind[k] += 1
            per_hour[h] += 1
    out.sort(key=lambda x: x[0])
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text('<?xml version="1.0" encoding="UTF-8"?>\n<routes>\n' + "".join(f"    {x}\n" for _, x in out)
                   + "</routes>\n")
    return {"perKind": per_kind, "perHour": per_hour, "trips": len(out)}


def build(dt):
    from simulate import GEOJSON, NET, OUT
    from simulate import WORK as SIM
    from simulate import base as base_mod
    demand = WORK / "daytype" / dt
    counts = scale_trips(WORK / "trips.xml", demand / "trips.xml", dt)
    shutil.copyfile(WORK / "taz.xml", demand / "taz.xml")
    final, tmp = SIM / f"base-{dt}", SIM / f"base-{dt}.building"
    if final.exists():
        raise SystemExit(f"{final} exists; snapshots are immutable (move it away to rebuild)")
    shutil.rmtree(tmp, ignore_errors=True)
    out = OUT / f"base-{dt}.json"
    report = base_mod.build(NET, GEOJSON, tmp, out, demand)
    adjustment = {"dayType": dt, "kindFactors": KIND_FACTORS, "hourFactors": [round(x, 3) for x in hour_factors(dt)],
                  "ratio": RATIO[dt], "trips": counts, "method": "demand.daytype (thin/clone of the weekday prior)"}
    report["meta"].update(dayType=dt, demandAdjustment=adjustment)
    (tmp / "run.json").write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n")
    traffic = json.loads(out.read_text())
    traffic["meta"].update(dayType=dt, demandAdjustment=adjustment)
    out.write_text(json.dumps(traffic, separators=(",", ":")) + "\n")
    tmp.rename(final)
    return dt, report["meta"]["runId"], report["iterations"][-1], report["final"], report["runtimeS"]


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["build", "demand"])
    ap.add_argument("day_types", nargs="+", choices=DAY_TYPES)
    a = ap.parse_args(argv)
    if a.cmd == "demand":
        for dt in a.day_types:
            print(dt, json.dumps(scale_trips(WORK / "trips.xml", WORK / "daytype" / dt / "trips.xml", dt)))
        return
    with ProcessPoolExecutor(len(a.day_types)) as pool:
        for r in pool.map(build, a.day_types):
            print(*r, flush=True)


if __name__ == "__main__":
    sys.exit(main())
