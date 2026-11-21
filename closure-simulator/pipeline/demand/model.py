"""Trip generation, distribution and time of day: daily car-driver segments -> hourly integer OD -> SUMO trips.

Segments (daily car-driver trips; zones: internal microzones, road gateways, village zones):
  internal  residents x trip rate x car share x driver share, minus residents' commuting car trips leaving the city;
            home-based (2 x returnHomeShare) half outward (P ~ residents, A ~ day population, gravity) and half its
            transpose (return); non-home-based P = A ~ day population (gravity)
  commute   SLDB 2021 daily commuters x car-driver share; in-commuters: external zone -> internal (A ~ day population,
            gravity) and back; out-commuters: internal (P ~ residents, gravity) -> external zone and back
  other     road gateways with an ŘSD census section: weekday cars at the cordon minus the commuting trips crossing it;
            the through share (by road class) goes gateway -> gateway without deterrence (no U-turn), the rest half
            in, half out of the city (A ~ day population, gravity)
Time of day: outward legs follow the sensor profile x (1 - return-home share by hour), return legs the profile x
return-home share, the rest the profile itself (each renormalised to sum 1).
"""
import csv
import io
import math
import random

from .gravity import furness

KINDS = ("internal", "inbound", "outbound", "through")


def car_share(km, bins):
    """Survey car share of trips of this length (PUMMO Graf 19 band containing km)."""
    for b in bins:
        lo, hi = b["km"]
        if km >= lo and (hi is None or km < hi):
            return b["car"]
    raise ValueError(f"no length band for {km} km")


def target_length(bins, max_km):
    """Mean length of survey car trips up to max_km (band midpoints, weights = trip share x car share)."""
    w = [(b["share"] * b["car"], (b["km"][0] + b["km"][1]) / 2) for b in bins
         if b["km"][1] is not None and b["km"][1] <= max_km]
    return sum(a * m for a, m in w) / sum(a for a, _ in w)


def commuters(commuting_csv):
    """{municipality: {"in"|"out": {"work", "school"}}} daily commuters; daily totals split into work and school by
    the all-frequency counts of the same row."""
    out = {}
    for r in csv.DictReader(io.StringIO(commuting_csv)):
        if r["lokalizace"] != "1_meziobecni":
            continue
        inbound = r["doj_obec_kod"] == "500496"
        m = r["op_obec_kod"] if inbound else r["doj_obec_kod"]
        daily, work, school = (float(r[k]) for k in ("dojizdka_celkova_denni", "dojizdka_prace", "dojizdka_skola"))
        if daily <= 0:
            continue
        d = out.setdefault(m, {"in": {"work": 0.0, "school": 0.0}, "out": {"work": 0.0, "school": 0.0}})
        side = d["in" if inbound else "out"]
        side["work"] += daily * work / (work + school)
        side["school"] += daily * school / (work + school)
    return out


def scale(values, total):
    s = sum(values)
    return [v * total / s if s else 0.0 for v in values]


def gravity(prod, attr, time, beta, mask=None):
    w = [[(mask[i][j] if mask else 1.0) * math.exp(-beta * time[i][j]) for j in range(len(attr))]
         for i in range(len(prod))]
    return furness(prod, attr, w)


def hour_profiles(sensor, return_home):
    """(outward, return, all-day) departure shares by hour, each summing to 1."""
    def norm(v):
        s = sum(v)
        return [x / s for x in v]
    return (norm([p * (1 - r) for p, r in zip(sensor, return_home)]),
            norm([p * r for p, r in zip(sensor, return_home)]), norm(list(sensor)))


def largest_remainder(values, total):
    """Integers summing to total, each the floor of its value plus one for the largest remainders (ties: order)."""
    floors = [int(v) for v in values]
    rest = total - sum(floors)
    if rest < 0 or rest > len(values):
        raise ValueError(f"cannot round {sum(values):.3f} to {total}")
    order = sorted(range(len(values)), key=lambda i: (-(values[i] - floors[i]), i))
    for i in order[:rest]:
        floors[i] += 1
    return floors


def integer_od(hourly):
    """hourly: 24 dicts {(o, d): fractional trips}. Daily total rounded, split over hours and then over cells by the
    largest-remainder method, so cells sum to their hour and hours to the day. Returns 24 dicts of positive ints."""
    totals = [sum(h.values()) for h in hourly]
    per_hour = largest_remainder(totals, round(sum(totals)))
    out = []
    for h, n in zip(hourly, per_hour):
        cells = sorted(h)
        counts = largest_remainder([h[c] for c in cells], n)
        out.append({c: k for c, k in zip(cells, counts) if k})
    return out


def trips(od, zones, seed):
    """SUMO trips from the hourly integer OD: departure uniform within the hour, source and sink edges drawn by
    weight (redrawn up to 20 times while equal). Sorted by departure; ids in that order."""
    rng = random.Random(seed)
    edges = {z["id"]: (sorted(z["sources"]), sorted(z["sinks"])) for z in zones}
    weights = {z["id"]: ([z["sources"][e] for e in edges[z["id"]][0]], [z["sinks"][e] for e in edges[z["id"]][1]])
               for z in zones}
    out = []
    for h, cells in enumerate(od):
        for (o, d) in sorted(cells):
            for _ in range(cells[(o, d)]):
                depart = round(h * 3600 + rng.random() * 3600, 2)
                if depart >= (h + 1) * 3600:
                    depart = round((h + 1) * 3600 - 0.01, 2)
                for _ in range(20):
                    f = rng.choices(edges[o][0], weights[o][0])[0]
                    t = rng.choices(edges[d][1], weights[d][1])[0]
                    if f != t:
                        break
                out.append((depart, o, d, f, t))
    out.sort()
    return out


def write_trips(rows, path):
    with open(path, "w") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<routes>\n')
        for i, (depart, o, d, fe, te) in enumerate(rows):
            f.write(f'    <trip id="{i}" depart="{depart:.2f}" from="{fe}" to="{te}" fromTaz="{o}" toTaz="{d}"/>\n')
        f.write("</routes>\n")


def write_taz(zones, path):
    with open(path, "w") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<tazs>\n')
        for z in zones:
            f.write(f'    <taz id="{z["id"]}">\n')
            for tag, key in (("tazSource", "sources"), ("tazSink", "sinks")):
                for e, w in normalised(z[key]).items():
                    f.write(f'        <{tag} id="{e}" weight="{w:.6f}"/>\n')
            f.write("    </taz>\n")
        f.write("</tazs>\n")


def normalised(weights):
    s = sum(weights.values())
    return {e: weights[e] / s for e in sorted(weights)}
