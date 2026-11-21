"""Weekday demand for the base run: workstream F's prior (data/work/demand/trips.xml + taz.xml) when both exist,
otherwise a clearly flagged placeholder of random passenger trips (randomTrips.py, fixed seed)."""
import sys
import xml.etree.ElementTree as ET
from collections import Counter

import sumolib

from bottleneck import run

from . import DEMAND, SEED, TOOLS

TRIPS = 120_000  # vehicle trips per weekday in the placeholder; an order of magnitude, not an estimate
# Departures per hour, relative: a generic urban weekday shape with the PUMMO survey peaks 07–08 and 15:30–16:30
# (research/01). Not fitted to any sensor.
PROFILE = [0.5, 0.3, 0.2, 0.2, 0.4, 1.4, 4.3, 7.8, 6.6, 5.4, 5.3, 5.6,
           5.9, 6.1, 6.8, 7.9, 7.9, 6.8, 5.3, 3.9, 2.8, 2.1, 1.4, 0.8]
# Gateways: edges where the network is cut (fringe) and the road is faster than 54 km/h, i.e. the rural and major
# roads leaving the model area, not dead-end streets. Their length-based weight is multiplied by FRINGE_FACTOR.
FRINGE_FACTOR = 30
FRINGE_SPEED_MS = 15.0
MIN_DISTANCE_M = 1000


def prior(d=DEMAND):
    trips, taz = d / "trips.xml", d / "taz.xml"
    return (trips, taz) if trips.exists() and taz.exists() else None


def hourly_rates(total=TRIPS, profile=PROFILE):
    s = sum(profile)
    return [round(total * p / s) for p in profile]


def placeholder(net, out, total=TRIPS, seed=SEED):
    """Trips weighted by edge length, gateways boosted, equidistant departures within each hour at the profile's
    rate; trips duarouter cannot route are dropped (--validate). Returns a summary for the run report."""
    out.parent.mkdir(parents=True, exist_ok=True)
    rates = hourly_rates(total)
    run([sys.executable, TOOLS / "randomTrips.py", "-n", net, "-o", out, "--seed", seed, "--begin", 0,
         "--end", 24 * 3600, "--insertion-rate", *rates, "--length", "--fringe-factor", FRINGE_FACTOR,
         "--fringe-threshold", FRINGE_SPEED_MS, "--vclass", "passenger", "--vehicle-class", "passenger",
         "--min-distance", MIN_DISTANCE_M, "--prefix", "p", "--validate"], out.parent)
    (out.parent / "routes.rou.xml").unlink(missing_ok=True)  # --validate's duarouter output; DUA routes afresh
    gateways = {e.getID() for e in sumolib.net.readNet(str(net)).getEdges()
                if e.is_fringe() and e.getSpeed() > FRINGE_SPEED_MS and e.allows("passenger")}
    by_hour, ends, n = Counter(), Counter(), 0
    for _, el in ET.iterparse(out):
        if el.tag == "trip":
            n += 1
            by_hour[int(float(el.get("depart")) // 3600)] += 1
            ends["gateway"] += (el.get("from") in gateways) + (el.get("to") in gateways)
            el.clear()
    return {"kind": "placeholder", "trips": n, "requested": sum(rates), "byHour": [by_hour[h] for h in range(24)],
            "gatewayEdges": len(gateways), "gatewayEndShare": round(ends["gateway"] / (2 * n), 3) if n else None,
            "method": f"randomTrips.py seed {seed}, edge weight = length, gateways x{FRINGE_FACTOR} (fringe edges "
                      f"> {FRINGE_SPEED_MS * 3.6:.0f} km/h), min distance {MIN_DISTANCE_M} m, validated by duarouter; "
                      "hourly profile generic with PUMMO peaks; not calibrated"}
