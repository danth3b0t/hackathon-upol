"""public/data/network.geojson: every non-internal edge as a WGS84 LineString with the attributes the map colours by.

Coordinates are netconvert's own inverse projection (plain-geo output, 6 decimals), thinned by Douglas-Peucker with
a 2 m tolerance (less than a lane width; end points kept) to stay near 4 MB.
"""
import json
import math

from .audit import plain_geo, road_class

TOLERANCE_M = 2.0
M_PER_DEG = 111_320


def simplify(coords, tol=TOLERANCE_M):
    """Douglas-Peucker on lon/lat, distances in metres on a local equirectangular plane."""
    kx = M_PER_DEG * math.cos(math.radians(coords[0][1]))
    pts = [(x * kx, y * M_PER_DEG) for x, y in coords]
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (xa, ya), (xb, yb) = pts[a], pts[b]
        length = math.hypot(xb - xa, yb - ya)
        worst, idx = tol, None
        for i in range(a + 1, b):
            x, y = pts[i]
            d = (abs((xb - xa) * (ya - y) - (xa - x) * (yb - ya)) / length if length
                 else math.hypot(x - xa, y - ya))
            if d > worst:
                worst, idx = d, i
        if idx is not None:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [c for c, k in zip(coords, keep) if k]


def geojson(d, main, passenger, problems, out):
    nodes, edges = plain_geo(d)
    by_edge = {}
    for p in problems:
        for e in p["edges"]:
            by_edge.setdefault(e, []).append(p["id"])
    features = []
    for eid in sorted(edges):
        a = edges[eid]
        features.append({"type": "Feature", "geometry": {"type": "LineString", "coordinates": simplify(a["coords"])},
                         "properties": {
                             "id": eid, "name": a.get("name"), "class": road_class(a.get("type", "")),
                             "lanes": int(a.get("numLanes", 1)), "speed_kmh": round(float(a["speed"]) * 3.6),
                             "priority": int(a.get("priority", -1)),
                             "tls": nodes[a["to"]].get("type", "").startswith("traffic_light"),
                             "passenger": eid in passenger, "in_main_component": eid in main, "problems": by_edge.get(eid, [])}})
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False,
                              separators=(",", ":")) + "\n")
    return len(features)
