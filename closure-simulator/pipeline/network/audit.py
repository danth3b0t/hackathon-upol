"""Audit of a built network: located netconvert warnings, passenger-car connectivity via netcheck.py, dead ends of
major roads, SUMO TLS at the Invipo controllers, and a one-hour low-demand micro smoke run."""
import json
import re
import sys
import time
import xml.etree.ElementTree as ET
from collections import defaultdict

import sumolib

from bottleneck import BIN, run

from . import TOOLS, open_osm
from .access import restrictions
from .build import controller_signals, road_signals, tls_points

MAJOR = ("motorway", "trunk", "primary", "secondary", "tertiary")
SHARE_TARGET = 0.99
ROOT_TRIES = 5
SMOKE = {"seed": 42, "end": 3600, "period": 3.0, "minDistanceM": 1000, "capS": 7200}
TYPES = {
    "unjoined_cluster": "Nespojený shluk uzlů křižovatky",
    "turn_signs": "Nepoužité směrové šipky jízdních pruhů",
    "ignored_restriction": "Ignorovaný zákaz odbočení",
    "tls_cycle": "Odhadnutá světelná signalizace s příliš dlouhým cyklem",
    "major_dead_end": "Slepý konec hlavní silnice ve městě",
    "outside_main_component": "Úseky ve městě mimo hlavní souvislou síť",
    "access_not_applied": "Zákaz vjezdu z OSM nepromítnutý do sítě",
    "service_only": "Jen dopravní obsluha (průjezd zatím povolen)",
}
WARNINGS = {
    "unjoined_cluster": re.compile(r"Not joining junctions ([^ ]+) \(.*\)\.$"),
    "turn_signs": re.compile(r"Cannot apply turn sign information for edge '([^']+)'"),
    "ignored_restriction": re.compile(r"Ignoring restriction relation '(\d+)'"),
    "tls_cycle": re.compile(r"The traffic light '([^']+)' has a high cycle time"),
}
NO_DIRECTION = "direction of restriction relation could not be determined"


def rings(boundary):
    """Closed lon/lat rings of the boundary relation (Overpass `out geom`); outer and inner alike."""
    rel = next(e for e in json.loads(boundary.read_text())["elements"] if e["type"] == "relation")
    parts = [[(p["lon"], p["lat"]) for p in m["geometry"]] for m in rel["members"]
             if m["type"] == "way" and m["role"] in ("outer", "inner")]
    out = []
    while parts:
        ring = parts.pop(0)
        while ring[0] != ring[-1]:
            for i, p in enumerate(parts):
                if p[0] == ring[-1] or p[-1] == ring[-1]:
                    ring += p[1:] if p[0] == ring[-1] else p[-2::-1]
                    parts.pop(i)
                    break
            else:
                raise RuntimeError(f"boundary ring does not close at {ring[-1]}")
        out.append(ring)
    return out


def inside(pt, city):
    """Even-odd rule, so inner rings (enclaves) count as outside."""
    x, y = pt
    hit = False
    for ring in city:
        for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
            if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
                hit = not hit
    return hit


def midpoint(coords):
    if len(coords) > 2:
        return coords[len(coords) // 2]
    (x1, y1), (x2, y2) = coords
    return (x1 + x2) / 2, (y1 + y2) / 2


def plain_geo(d):
    """Nodes and edges of geo.{nod,edg}.xml with lon/lat coordinates."""
    nodes = {n.get("id"): dict(n.attrib) for n in ET.parse(d / "geo.nod.xml").getroot().iter("node")}
    edges = {}
    for e in ET.parse(d / "geo.edg.xml").getroot().iter("edge"):
        a = dict(e.attrib)
        ends = [nodes[a["from"]], nodes[a["to"]]]
        a["coords"] = ([tuple(map(float, p.split(","))) for p in a["shape"].split()] if "shape" in a
                       else [(float(n["x"]), float(n["y"])) for n in ends])
        edges[a["id"]] = a
    return nodes, edges


def road_class(edge_type):
    return edge_type.split("|")[0].split(".", 1)[-1]


def osm_index(path):
    nodes, ways, rels = {}, {}, {}
    with open_osm(path) as f:
        for _, el in ET.iterparse(f):
            if el.tag == "node":
                nodes[el.get("id")] = (float(el.get("lon")), float(el.get("lat")))
            elif el.tag == "way":
                ways[el.get("id")] = [nd.get("ref") for nd in el.iter("nd")]
            elif el.tag == "relation":
                rels[el.get("id")] = [(m.get("type"), m.get("ref"), m.get("role")) for m in el.iter("member")]
            if el.tag in ("node", "way", "relation"):
                el.clear()
    return nodes, ways, rels


def origins(edge):
    """OSM way ids merged into an edge (lane param origId from --output.original-names)."""
    return sorted({w for lane in edge.getLanes() for w in (lane.getParam("origId") or "").split()})


def tag_text(r):
    return ", ".join(f"{k}={v}" for k, v in r["tags"].items())


def why_outside(group, net, main, inside_city, access_ways):
    """Czech classification of a group of edges outside the main component, and whether it is a possible import bug:
    an edge that can only turn around (or stops) where other car edges continue, without a connection to them."""
    bars = sorted({tag_text(access_ways[w]) for e in group for w in origins(net.getEdge(e)) if w in access_ways})

    def explore(start, forward):
        """None if the start edge reaches (forward) or is reached from (backward) the main component, else the edges
        explored and the nodes where they end, as (edge, node) pairs."""
        seen, stack = {start}, [start]
        while stack:
            e = net.getEdge(stack.pop())
            nxt = [o for o in (e.getOutgoing() if forward else e.getIncoming()) if o.allows("passenger")]
            if any(o.getID() in main for o in nxt):
                return None
            for o in nxt:
                if o.getID() not in seen:
                    seen.add(o.getID())
                    stack.append(o.getID())
        return [(net.getEdge(e), net.getEdge(e).getToNode() if forward else net.getEdge(e).getFromNode()) for e in seen]

    regions = {}
    for forward in (True, False):
        found = [r for r in (explore(e, forward) for e in group) if r is not None]
        if found:
            regions[forward] = {e.getID(): (e, node) for r in found for e, node in r}.values()
    missing = " i ".join(sorted("výjezd" if f else "vjezd" for f in regions))  # "vjezd", "výjezd", "vjezd i výjezd"

    def around(node, forward):
        return node.getOutgoing() if forward else node.getIncoming()

    def stranded(e, node, forward):
        back = (lambda o: o.getToNode() is e.getFromNode()) if forward else (lambda o: o.getFromNode() is e.getToNode())
        used = [o for o in (e.getOutgoing() if forward else e.getIncoming()) if o.allows("passenger") and not back(o)]
        return not used and any(o.allows("passenger") and not back(o) and o is not e for o in around(node, forward))

    unconnected = sorted({e.getID() for forward, region in regions.items() for e, node in region
                          if stranded(e, node, forward)})
    if unconnected:
        return (f"Možná chyba importu – chybí spojení na navazující úseky ({', '.join(unconnected)}); "
                "ověřit zákazy odbočení v OSM", True)
    barring = sorted({tag_text(access_ways[w]) for forward, region in regions.items() for _, node in region
                      for o in around(node, forward) if not o.allows("passenger")
                      for w in origins(o) if "passenger" in access_ways.get(w, {}).get("denied", ())})
    if barring:
        return f"Odříznuto zákazem vjezdu – {missing} jen přes úseky s {'; '.join(barring)}", False
    if bars:
        return f"Omezený vjezd v OSM ({'; '.join(bars)}), {missing} jen po neimportovaných komunikacích", False
    if any(not inside_city(node.getID()) and not [o for o in around(node, forward) if o.allows("passenger")]
           for forward, region in regions.items() for _, node in region):
        return f"Okraj výřezu – {missing} vede za hranici staženého území (vnější brána)", False
    return f"Chybí {missing} pro auta: navazují jen neimportované komunikace (service, pěší, chodníky)", False


def reachable(net_file, root, option, out):
    # --source=ID: opposite-direction edge ids start with "-"
    run([sys.executable, TOOLS / "net" / "netcheck.py", net_file, "--vclass", "passenger", f"--{option}={root}",
         "-o", out], out.parent)
    return {line.split(":", 1)[1] for line in out.read_text().split()}


def strong_component(net_file, net, candidates, passenger, work):
    """The largest passenger strongly connected component: edges netcheck.py finds both reachable from a root edge
    (--source) and reaching it (--destination). It must hold more than half of all passenger edges, so that no other
    component can be larger."""
    roots = sorted(candidates, key=lambda e: (-net.getEdge(e).getPriority(), -net.getEdge(e).getLaneNumber(), e))
    for root in roots[:ROOT_TRIES]:
        scc = (reachable(net_file, root, "source", work / "from-root.txt")
               & reachable(net_file, root, "destination", work / "to-root.txt"))
        if 2 * len(scc) > len(passenger):
            return root, scc
    raise RuntimeError(f"no strongly connected component with most passenger edges around {roots[:ROOT_TRIES]}")


def audit(d, osm, boundary, controllers=()):
    city = rings(boundary)
    nodes, edges = plain_geo(d)
    net = sumolib.net.readNet(str(d / "net.net.xml"))
    pos = {i: (float(n["x"]), float(n["y"])) for i, n in nodes.items()}
    osm_nodes, osm_ways, osm_rels = osm_index(osm)
    access_ways = restrictions(osm)
    touching = defaultdict(set)
    for e, a in edges.items():
        touching[a["from"]].add(e)
        touching[a["to"]].add(e)
    tls_nodes = defaultdict(list)
    for i, n in nodes.items():
        if n.get("type", "").startswith("traffic_light"):
            tls_nodes[n.get("tl", i)].append(i)

    passenger = {e.getID() for e in net.getEdges() if e.allows("passenger")}
    city_edges = {e for e, a in edges.items() if inside(midpoint(a["coords"]), city)}
    root, main = strong_component(d / "net.net.xml", net, passenger & city_edges, passenger, d)
    found = defaultdict(list)  # type -> [(lon/lat or None, message, edges)]

    def at(node_ids):
        pts = [p for p in (pos.get(n) or osm_nodes.get(n) for n in node_ids) if p]
        return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)) if pts else None

    prev, seen = "", set()
    for line in (d / "netconvert.log").read_text().splitlines():
        text = line.removeprefix("Warning: ")
        for kind, pattern in WARNINGS.items():
            m = pattern.match(text)
            if not m or text in seen:  # netconvert reports high cycle times twice
                continue
            seen.add(text)
            if kind == "unjoined_cluster":
                ids = m[1].split(",")
                found[kind].append((at(ids), text, set().union(*(touching[i] for i in ids))))
            elif kind == "turn_signs":
                e = edges.get(m[1])
                found[kind].append((e["coords"][-1] if e else None, text, {m[1]} & edges.keys()))
            elif kind == "ignored_restriction":
                members = osm_rels.get(m[1], [])
                via = [r for t, r, role in members if role == "via" and t == "node"]
                via += [n for t, r, role in members if role == "via" and t == "way" for n in osm_ways.get(r, [])]
                ids = via or [n for t, r, _ in members if t == "way" for n in osm_ways.get(r, [])]
                message = f"{text} ({NO_DIRECTION})" if prev == NO_DIRECTION else text
                found[kind].append((at(ids), message, set().union(*(touching[i] for i in via))))
            else:
                ids = tls_nodes.get(m[1], [])
                found[kind].append((at(ids), text, {e for i in ids for e in touching[i] if edges[e]["to"] == i}))
        prev = text

    for e in sorted(net.getEdges(), key=lambda e: e.getID()):
        cls = road_class(e.getType())
        end = e.getToNode()
        if cls.removesuffix("_link") not in MAJOR or not e.allows("passenger") or not inside(pos[end.getID()], city):
            continue
        onward = [o for o in e.getOutgoing() if o.allows("passenger") and o.getToNode() is not e.getFromNode()]
        if not onward:
            found["major_dead_end"].append((pos[end.getID()], f"{cls} {e.getName() or e.getID()}: slepý konec, "
                                            "pokračuje jen otočením", {e.getID()}))

    # edges outside the main component, grouped into connected pieces
    rest = sorted((passenger & city_edges) - main)
    parent = {}

    def find(x):
        while parent.setdefault(x, x) != x:
            x = parent[x]
        return x

    for e in rest:
        for n in (edges[e]["from"], edges[e]["to"]):
            parent[find(("node", n))] = find(("edge", e))
    groups = defaultdict(list)
    for e in rest:
        groups[find(("edge", e))].append(e)
    bugs = 0
    for g in sorted(groups.values()):
        names = sorted({edges[e].get("name") for e in g} - {None})
        why, bug = why_outside(g, net, main, lambda n: inside(pos[n], city), access_ways)
        bugs += bug
        found["outside_main_component"].append((midpoint(edges[g[0]]["coords"]), (
            f"{why}. Úseků: {len(g)} ({', '.join(names) or 'bez jména'})."), set(g)))

    # vehicle-access tags: every way that bars cars must leave no edge open to them
    edges_of = defaultdict(list)
    for e in net.getEdges():
        for w in origins(e):
            edges_of[w].append(e)
    barred = {w: r for w, r in access_ways.items() if "passenger" in r["denied"]}
    open_to_cars = {w: sorted(e.getID() for e in edges_of[w] if e.allows("passenger")) for w in barred}
    for w, r in sorted(barred.items(), key=lambda i: int(i[0])):
        if open_to_cars[w]:
            found["access_not_applied"].append((midpoint(edges[open_to_cars[w][0]]["coords"]), (
                f"Cesta OSM {w} ({tag_text(r)}): úseky dál povolují osobní auta"), set(open_to_cars[w])))
    for w, r in sorted(access_ways.items(), key=lambda i: int(i[0])):
        ids = sorted(e.getID() for e in edges_of[w])
        if r["service"] and ids:
            found["service_only"].append((midpoint(edges[ids[0]]["coords"]), (
                f"Jen dopravní obsluha ({tag_text(r)}); model zatím pouští i průjezd"), set(ids)))

    problems = []
    for kind in TYPES:
        for n, (pt, message, ids) in enumerate(found[kind], 1):
            problems.append({"id": f"{kind}-{n}", "type": kind,
                             "lon": round(pt[0], 6) if pt else None, "lat": round(pt[1], 6) if pt else None,
                             "message": message, "edges": sorted(ids)})
    city_passenger = passenger & city_edges
    return {
        "counts": {
            "edges": len(edges), "passengerEdges": len(passenger),
            "tramOnlyEdges": sum(1 for e in net.getEdges() if e.allows("tram") and not e.allows("passenger")),
            "inCityPassengerEdges": len(city_passenger), "junctions": len(nodes),
            "signalisedJunctions": sum(len(v) for v in tls_nodes.values()), "tlsPrograms": len(tls_nodes),
        },
        "component": {"root": root, "size": len(main), "inCity": len(city_passenger & main),
                      "share": len(city_passenger & main) / len(city_passenger)},
        "main": main, "passenger": passenger,
        "outsideBugs": bugs,
        "access": {"barredWays": len(barred), "inNetwork": sum(1 for w in barred if edges_of[w]),
                   "applied": sum(1 for w in barred if edges_of[w] and not open_to_cars[w]),
                   "serviceOnlyWays": len(found["service_only"])},
        "controllers": [{"id": c["id"], "name": c["name"], "status": c["status"], "osmSignals": near, "tls": ok}
                        for c, near, ok in controller_signals(controllers, road_signals(osm), tls_points(d))],
        "problems": problems,
    }


def smoke(net, work, cfg=SMOKE):
    """One hour of random passenger trips (fixed seed, validated by duarouter) in the micro model."""
    work.mkdir(parents=True, exist_ok=True)
    run([sys.executable, TOOLS / "randomTrips.py", "-n", net, "-o", "trips.xml", "--seed", cfg["seed"],
         "--begin", 0, "--end", cfg["end"], "--period", cfg["period"], "--vclass", "passenger",
         "--min-distance", cfg["minDistanceM"], "--validate"], work)
    trips = sum(1 for _, el in ET.iterparse(work / "trips.xml") if el.tag == "trip")
    start = time.perf_counter()
    run([BIN / "sumo", "-n", net, "-r", "trips.xml", "--seed", cfg["seed"], "--end", cfg["capS"], "--no-step-log",
         "--duration-log.statistics", "--statistic-output", "stats.xml"], work)
    runtime = time.perf_counter() - start
    s = ET.parse(work / "stats.xml").getroot()
    return {**cfg, "trips": trips, "inserted": int(s.find("vehicles").get("inserted")),
            "arrived": int(s.find("vehicleTripStatistics").get("count")),
            "teleports": {k: int(v) for k, v in s.find("teleports").attrib.items()},
            "collisions": int(s.find("safety").get("collisions")), "runtimeS": round(runtime, 1)}
