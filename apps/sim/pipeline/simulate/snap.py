"""Detour snapping (CONTRACT.md §5): a Valhalla detour polyline -> directed SUMO edges and the largest simulated
increase in flow on them.

The polyline is sampled every STEP_M metres; each sample takes the nearest passenger edge within SNAP_M whose
local direction is within MAX_HEADING of the polyline's (so the opposite carriageway never matches). Geometry is
public/data/network.geojson (edges in base order, coordinates in driving direction).
"""
import json
import math

from sensors.net import Net, angle_diff, bearing

STEP_M = 10
SNAP_M = 15
MAX_HEADING = 30
MIN_MATCHED_SHARE = 0.8
MIN_EDGE_M = 20


class Invalid(ValueError):
    """Bad input; Czech message."""


def network(geojson):
    """Net on the local metric plane from network.geojson -> (net, edge ids in file order)."""
    features = json.loads(geojson.read_text())["features"]
    plane = Net({}, {})  # only for its lon/lat -> metres projection
    edges, ids = {}, []
    for f in features:
        p = f["properties"]
        ids.append(p["id"])
        coords = f["geometry"]["coordinates"]
        if len(coords) < 2:
            continue
        edges[p["id"]] = {"from": None, "to": None, "name": p.get("name"), "cls": p.get("class"),
                          "passenger": p.get("passenger", True),
                          "pts": [plane.xy(lon, lat) for lon, lat in coords]}
    return Net({}, edges), ids


def _points(coords):
    if (not isinstance(coords, list) or len(coords) < 2
            or not all(isinstance(c, list) and len(c) == 2 and all(isinstance(v, (int, float)) for v in c)
                       and -180 <= c[0] <= 180 and -90 <= c[1] <= 90 for c in coords)):
        raise Invalid("Pole coords musí být seznam alespoň dvou bodů [lon, lat].")
    return coords


def match(net, coords):
    """-> ([(edge id, matched metres)] in travel order, matched share of the polyline length)."""
    pts = [net.xy(lon, lat) for lon, lat in _points(coords)]
    cum = [0.0]
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        cum.append(cum[-1] + math.hypot(x2 - x1, y2 - y1))
    total = cum[-1]
    if total == 0:
        return [], 0.0

    def at(t):
        for (x1, y1), (x2, y2), c1, c2 in zip(pts, pts[1:], cum, cum[1:]):
            if t <= c2 and c2 > c1:
                f = (t - c1) / (c2 - c1)
                return x1 + f * (x2 - x1), y1 + f * (y2 - y1)
        return pts[-1]

    n = max(1, math.ceil(total / STEP_M))
    step = total / n
    out, matched = [], 0.0
    for k in range(n):
        t = (k + 0.5) * step  # sample centres: each stands for one step of the polyline
        (x1, y1), (x2, y2) = at(max(0.0, t - 5)), at(min(total, t + 5))
        heading = bearing(x2 - x1, y2 - y1)
        x, y = at(t)
        near = net.near(x, y, SNAP_M)
        snap = next((s for s in near if angle_diff(s.heading, heading) <= MAX_HEADING), None)
        if snap is None and out:  # at a turn the local heading is blurred: stay on the edge just driven
            snap = next((s for s in near if s.edge == out[-1][0]), None)
        if snap is None:
            continue
        matched += step
        if out and out[-1][0] == snap.edge:
            out[-1][1] += step
        else:
            out.append([snap.edge, step])
    return [(e, m) for e, m in out], matched / total


def snap(net, ids, coords, result=None, hours=None):
    edges, share = match(net, coords)
    metres = {}
    for e, m in edges:
        metres[e] = metres.get(e, 0.0) + m
    # a parallel ramp or a crossing touched by a sample or two is not on the detour
    seen, rows = set(), []
    for e, _ in edges:
        if e not in seen and metres[e] >= min(MIN_EDGE_M, 0.5 * net.length(e)):
            seen.add(e)
            rows.append({"id": e, "name": net.edges[e]["name"], "length_m": round(net.length(e), 1)})
    best = None
    if result is not None and share >= MIN_MATCHED_SHARE:
        if result.get("kind") != "closure":
            raise Invalid("Výsledek není simulace uzavírky (chybí změna intenzit).")
        if hours is None:
            hours = result["closures"]["subject"]["hours"]
        index = {e: i for i, e in enumerate(ids)}
        flow = result["delta"]["flow"]
        for e in seen:
            for h in hours:
                v = flow[index[e]][h]
                if v > 0 and (best is None or v > best["value"]):
                    best = {"edge": e, "name": net.edges[e]["name"], "hour": h, "value": v}
    return {"edges": rows, "matched_share": round(share, 3), "max_delta_flow": best}


def run(spec, base_root, cache_root, geojson):
    """CLI body: spec {day_type, coords, result_key?, hours?} -> output dict."""
    from . import dayrun

    if not isinstance(spec, dict):
        raise Invalid("Vstup musí být objekt JSON s poli day_type a coords.")
    _points(spec.get("coords"))
    hours = spec.get("hours")
    if hours is not None and (not isinstance(hours, list) or not hours
                              or not all(type(h) is int and 0 <= h < 24 for h in hours)):
        raise Invalid("Pole hours musí být neprázdný seznam celých hodin 0–23.")
    net, ids = network(geojson)
    result = None
    if spec.get("result_key") is not None:
        dt = dayrun.day_type(spec)
        base = dayrun.load_base(base_root, dt)
        if ids != base["edges"]["ids"]:
            raise RuntimeError(f"{geojson} does not list the base's edges in order")
        key = spec["result_key"]
        if not isinstance(key, str) or not key.isalnum():
            raise Invalid("Neplatný klíč výsledku.")
        path = cache_root / dayrun.namespace(base) / f"{key}.json"
        if not path.is_file():
            raise Invalid("Výsledek simulace nenalezen (jiný typ dne nebo nový základní model?).")
        result = json.loads(path.read_bytes())
    return snap(net, ids, spec["coords"], result, hours)
