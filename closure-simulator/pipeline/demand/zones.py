"""Zones of the demand prior on the SUMO network and their source/sink edges.

  internal  61 Olomouc microzones: passenger edges of the main strongly connected component whose midpoint lies in the
            zone, on residential .. secondary roads (where cars park and enter traffic), weight = edge length
  gateway   road: one per motorway..tertiary road leaving the network extract (a passenger dead end outside the
            extract's bbox shrunk by FRINGE_INSET_M; two carriageways within GATEWAY_MERGE_M merge), sources = the
            inbound boundary edges, sinks = the outbound ones
            village: a neighbouring municipality whose admin centre lies inside the extract; its loading edges are
            those within VILLAGE_RADIUS_M of the centre, outside Olomouc, same classes and weight as internal zones
"""
import json
import math
from collections import defaultdict

import sumolib

from network.audit import inside, midpoint, plain_geo, road_class

LOADING = ("residential", "living_street", "unclassified", "tertiary", "secondary")
MAJOR = ("motorway", "trunk", "primary", "secondary", "tertiary")
FRINGE_INSET_M = 300
GATEWAY_MERGE_M = 600
VILLAGE_RADIUS_M = 600
COMPASS = ("S", "SV", "V", "JV", "J", "JZ", "Z", "SZ")  # 0° = north, clockwise
CLASS_LABEL = {"motorway": "dálnice", "trunk": "silnice pro motorová vozidla", "primary": "silnice I. třídy",
               "secondary": "silnice II. třídy", "tertiary": "silnice III. třídy"}  # OSM class, not the legal one


def metres(a, b):
    k = 111_320 * math.cos(math.radians((a[1] + b[1]) / 2))
    return math.hypot((a[0] - b[0]) * k, (a[1] - b[1]) * 111_320)


def bearing(origin, p):
    k = math.cos(math.radians(origin[1]))
    return math.degrees(math.atan2((p[0] - origin[0]) * k, p[1] - origin[1])) % 360


def to_segment(p, a, b):
    """Metres from p to segment a-b on a local equirectangular plane."""
    k = 111_320 * math.cos(math.radians(p[1]))
    px, py, ax, ay, bx, by = p[0] * k, p[1] * 111_320, a[0] * k, a[1] * 111_320, b[0] * k, b[1] * 111_320
    dx, dy = bx - ax, by - ay
    t = 0.0 if dx == dy == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def to_line(p, lines):
    return min(to_segment(p, a, b) for line in lines for a, b in zip(line, line[1:]))


class Net:
    """The SUMO network with lon/lat geometry (netconvert's plain-geo output), the passenger successor graph, its
    largest strongly connected component (`main`) and the edges reachable from it / reaching it."""

    def __init__(self, net_dir):
        self.sumo = sumolib.net.readNet(str(net_dir / "net.net.xml"))
        self.nodes, geo = plain_geo(net_dir)
        self.edges = {}
        for e in self.sumo.getEdges(withInternal=False):
            g = geo[e.getID()]
            self.edges[e.getID()] = {
                "id": e.getID(), "cls": road_class(e.getType()), "passenger": e.allows("passenger"),
                "length": e.getLength(), "speed": e.getSpeed(), "name": e.getName(), "coords": g["coords"],
                "mid": midpoint(g["coords"]), "from": g["from"], "to": g["to"]}
        self.succ = {eid: sorted(o.getID() for o in self.sumo.getEdge(eid).getAllowedOutgoing("passenger"))
                     if a["passenger"] else [] for eid, a in self.edges.items()}
        self.main = largest_component(self.succ)
        self.from_main = reach(self.succ, self.main)
        pred = defaultdict(list)
        for e, outs in self.succ.items():
            for o in outs:
                pred[o].append(e)
        self.to_main = reach(pred, self.main)

    def lonlat(self, node):
        n = self.nodes[node]
        return float(n["x"]), float(n["y"])


def reach(graph, start):
    seen, stack = set(start), list(start)
    while stack:
        for o in graph.get(stack.pop(), ()):
            if o not in seen:
                seen.add(o)
                stack.append(o)
    return seen


def largest_component(succ):
    """Largest strongly connected component of the edge graph (iterative Tarjan)."""
    index, low, on_stack, stack, best = {}, {}, set(), [], set()
    counter = 0
    for root in sorted(succ):
        if root in index:
            continue
        work = [(root, iter(succ[root]))]
        index[root] = low[root] = counter
        counter += 1
        stack.append(root)
        on_stack.add(root)
        while work:
            v, it = work[-1]
            for w in it:
                if w not in index:
                    index[w] = low[w] = counter
                    counter += 1
                    stack.append(w)
                    on_stack.add(w)
                    work.append((w, iter(succ[w])))
                    break
                if w in on_stack:
                    low[v] = min(low[v], index[w])
            else:
                work.pop()
                if work:
                    low[work[-1][0]] = min(low[work[-1][0]], low[v])
                if low[v] == index[v]:
                    comp = set()
                    while True:
                        w = stack.pop()
                        on_stack.discard(w)
                        comp.add(w)
                        if w == v:
                            break
                    if len(comp) > len(best):
                        best = comp
    return best


def loading_edges(edges, main, polygon=None, centre=None, radius=None, exclude=None):
    """{edge id: weight} for the passenger edges of `main` on LOADING roads whose midpoint lies inside `polygon`
    (lon/lat rings, even-odd) or within `radius` metres of `centre`, and not inside `exclude`; weight = length (m)."""
    out = {}
    for eid in sorted(main):
        a = edges[eid]
        if not a["passenger"] or a["cls"] not in LOADING:
            continue
        if polygon is not None and not inside(a["mid"], polygon):
            continue
        if centre is not None and metres(a["mid"], centre) > radius:
            continue
        if exclude is not None and inside(a["mid"], exclude):
            continue
        out[eid] = round(a["length"], 2)
    return out


def polygon_rings(geometry):
    if geometry["type"] == "Polygon":
        return [[tuple(p) for p in ring] for ring in geometry["coordinates"]]
    return [[tuple(p) for p in ring] for poly in geometry["coordinates"] for ring in poly]


def centroid(ring):
    """Area centroid of a closed lon/lat ring (planar; fine at city scale)."""
    a = cx = cy = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        c = x1 * y2 - x2 * y1
        a, cx, cy = a + c, cx + (x1 + x2) * c, cy + (y1 + y2) * c
    return cx / (3 * a), cy / (3 * a)


def internal_zones(net, microzones_path):
    """Internal zones in microzone id order with their indicators and loading edges."""
    zones = []
    for f in sorted(json.loads(microzones_path.read_text())["features"], key=lambda f: f["properties"]["id"]):
        p = f["properties"]
        poly = polygon_rings(f["geometry"])
        outer = max(poly, key=lambda r: abs(centroid_area(r)))
        edges = loading_edges(net.edges, net.main, polygon=poly)
        zones.append({"id": f"z{p['id']}", "name": p["name"], "kind": "internal", "centre": centroid(outer),
                      "residents": p["sum_BOBYOSL21"] or 0, "dayPopulation": p["PopGrid_Denni"] or 0,
                      "rings": poly, "sources": edges, "sinks": edges})
    return zones


def centroid_area(ring):
    return sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(ring, ring[1:])) / 2


def fringe_ends(net, box):
    """Dead ends of passenger motorway..tertiary edges outside the bbox shrunk by FRINGE_INSET_M:
    [(node, lon/lat, class, 'source'|'sink', edge id)]."""
    s, w, n, e = box
    dlat = FRINGE_INSET_M / 111_320
    dlon = dlat / math.cos(math.radians((s + n) / 2))
    inner = (s + dlat, w + dlon, n - dlat, e - dlon)
    ends = []
    for eid, a in sorted(net.edges.items()):
        cls = a["cls"].removesuffix("_link")
        if not a["passenger"] or cls not in MAJOR:
            continue
        edge = net.sumo.getEdge(eid)
        fn, tn = edge.getFromNode(), edge.getToNode()
        if not [i for i in fn.getIncoming() if i.allows("passenger") and i.getFromNode() is not tn]:
            ends.append((fn.getID(), net.lonlat(fn.getID()), cls, "source", eid))
        if not [o for o in tn.getOutgoing() if o.allows("passenger") and o.getToNode() is not fn]:
            ends.append((tn.getID(), net.lonlat(tn.getID()), cls, "sink", eid))
    return [x for x in ends if not (inner[0] < x[1][1] < inner[2] and inner[1] < x[1][0] < inner[3])]


def road_gateways(net, box, centre):
    """One gateway per road leaving the extract. Ends of the same class within GATEWAY_MERGE_M are one road (two
    carriageways); sources must reach the main component and sinks be reachable from it, others are dropped. A road
    left without an inbound or an outbound edge is skipped. Returns (gateways, skipped)."""
    groups = []
    for end in fringe_ends(net, box):
        for g in groups:
            if g["cls"] == end[2] and any(metres(end[1], p) <= GATEWAY_MERGE_M for p in g["points"]):
                break
        else:
            g = {"cls": end[2], "points": [], "sources": {}, "sinks": {}, "nodes": set()}
            groups.append(g)
        g["points"].append(end[1])
        g["nodes"].add(end[0])
        g["sources" if end[3] == "source" else "sinks"][end[4]] = 1.0
    out, skipped = [], []
    for g in groups:
        bad = [e for e in g["sources"] if e not in net.to_main] + [e for e in g["sinks"] if e not in net.from_main]
        g["sources"] = {e: w for e, w in g["sources"].items() if e in net.to_main}
        g["sinks"] = {e: w for e, w in g["sinks"].items() if e in net.from_main}
        if not g["sources"] or not g["sinks"]:
            skipped.append({"class": g["cls"], "lon": round(g["points"][0][0], 6), "lat": round(g["points"][0][1], 6),
                            "reason": f"no inbound or no outbound edge connected to the main component "
                                      f"(disconnected: {', '.join(sorted(bad))})"})
            continue
        lon = sum(p[0] for p in g["points"]) / len(g["points"])
        lat = sum(p[1] for p in g["points"]) / len(g["points"])
        names = sorted({net.edges[e]["name"] for e in [*g["sources"], *g["sinks"]]} - {""})
        out.append({"kind": "gateway", "type": "road", "cls": g["cls"], "centre": (lon, lat),
                    "points": g["points"], "edgeName": names[0] if names else None,
                    "bearing": bearing(centre, (lon, lat)), "sources": g["sources"], "sinks": g["sinks"]})
    out.sort(key=lambda g: g["bearing"])
    for i, g in enumerate(out, 1):
        g["id"] = f"g{i:02d}"
    return out, skipped


def road_label(section):
    """ŘSD road number as signed: D46, I/55, II/435, III/44317."""
    road = section["road"].split()[0]
    return road if road.startswith("D") else f"{('I', 'II', 'III')[int(section['class']) - 2]}/{road.lstrip('0')}"


def match_rsd(gateways, sections, rule):
    """Attach each gateway's ŘSD census section by the rule in params.json (rsdMatch); returns notes."""
    notes = []
    for g in gateways:
        near = sorted((min(to_line(p, s["lines"]) for p in g["points"]), s["id"]) for s in sections)
        by_id = {s["id"]: s for s in sections}
        hit = by_id[near[0][1]] if near and near[0][0] <= rule["maxDistanceM"] else None
        if hit and hit["cars"] <= 0:
            same = sorted((min(to_line(p, s["lines"]) for p in g["points"]), s["id"]) for s in sections
                          if s["road"] == hit["road"] and s["cars"] > 0)
            if same and same[0][0] <= rule["sameRoadFallbackKm"] * 1000:
                notes.append(f"{g['id']}: section {hit['id']} has no counts; using {same[0][1]} of road "
                             f"{hit['road']} {same[0][0] / 1000:.1f} km away")
                hit = by_id[same[0][1]]
            else:
                notes.append(f"{g['id']}: section {hit['id']} has no counts and no counted section of road "
                             f"{hit['road']} within {rule['sameRoadFallbackKm']} km")
                hit = None
        g["rsd"] = hit
    shared = defaultdict(list)
    for g in gateways:
        if g["rsd"]:
            shared[g["rsd"]["id"]].append(g)
    for sid, gs in shared.items():
        for g in gs:
            g["rsdShare"] = 1 / len(gs)
        if len(gs) > 1:
            notes.append(f"section {sid} is split equally between {', '.join(g['id'] for g in gs)}")
    for g in gateways:
        dirn = COMPASS[int((g["bearing"] + 22.5) // 45) % 8]
        label = road_label(g["rsd"]) if g["rsd"] else (g["edgeName"] or CLASS_LABEL[g["cls"]])
        g["name"] = f"{label} ({dirn})"
    return notes


def village_zones(net, villages, city, internal):
    """Neighbouring municipalities whose admin centre lies inside the extract's main component area: loading edges
    within VILLAGE_RADIUS_M of the centre and outside Olomouc. Municipalities inside an internal zone (Bystrovany is a
    microzone) or without loading edges are left to the road gateways."""
    out, skipped = [], []
    for v in villages:
        c = (v["lon"], v["lat"])
        if inside(c, city):
            continue
        host = next((z["id"] for z in internal if inside(c, z["rings"])), None)
        edges = loading_edges(net.edges, net.main, centre=c, radius=VILLAGE_RADIUS_M, exclude=city)
        if host or not edges:
            skipped.append({"code": v["code"], "name": v["name"],
                            "reason": f"inside internal zone {host}" if host else "no loading edges in the extract"})
            continue
        out.append({"id": f"v{v['code']}", "code": v["code"], "name": v["name"], "kind": "gateway",
                    "type": "village", "centre": c, "sources": edges, "sinks": edges})
    return out, skipped
