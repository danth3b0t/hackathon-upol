"""Invipo signal controllers -> SUMO TLS junctions, and their vehicle detectors -> approach edges.

Layouts are image pixels, not georeferenced. A detector's arm is its bearing from the centre of the layout's car
signal heads, read north-up (image y grows southwards). CROSS names vehicle detectors D<V|S><group><position><lane>
(V car signal, S green arrow); the positions along one lane count the same vehicles. Which detector sits on which
SUMO lane cannot be told from the layout, so detectors are aggregated to one sensor per approach edge.
"""
import math
import re
from collections import defaultdict

from .net import angle_diff, bearing

TLS_RADIUS = 30  # controller -> nearest TLS node (PLAN: 52/52 within 30 m or a reason)
JUNCTION_RADIUS = 60  # nodes of the matched TLS that belong to this junction (joined TLS can span several)
NODE_RADIUS = 25  # junction nodes when the network has no TLS there
UPSTREAM = 30  # approach bearing: centre -> point this far upstream on the approach
DETECTOR_OFFSET = 25  # estimated detector position on its arm, for the map and the snap distance
MAX_HEADING = 30
TIE = 15  # approaches this close in bearing: prefer the main road (slip lanes, parallel service edges)
VEHICLE = re.compile(r"^D([VS])((?:[A-Z]_)*[A-Z])", re.I)
CAR_SIGNALS = ("SignalGroupCar", "SignalGroupAdditionalGreenArrow")
# truth-data-audit.md (route-optimizer, 21 Nov 2026): arm bearings cannot reveal a 90 degree rotation of a four-arm
# layout, so these stay rejected; the evidence was main-road volumes on side streets.
UNRELIABLE = {
    "126": "Jeden řadič řídí dvě křižovatky; skupiny detektorů z více ramen se překrývají (truth-data-audit).",
    "128": "Nákres pootočený o ~90°: ~900 voz/h na Roháče z Dubé / Sladovní, ~130 na Pavlovické (truth-data-audit).",
    "136": "Nákres pootočený o ~90°: ~1 000 voz/h na tř. Svornosti, ~200 na Foerstrově / I/35 (truth-data-audit).",
}


def short(name):
    """'130 Komenského x Husova (Bristol), Olomouc' -> '130'."""
    return name.split()[0] if name else ""


def compass(b):
    return ["S", "SV", "V", "JV", "J", "JZ", "Z", "SZ"][int((b + 22.5) // 45) % 8]


def vehicle_groups(layout):
    """{group: [(dx, dy) pixel offsets of its detectors from the centre, north-up]}, detector ids per group, and
    the detectors skipped (tram DT*, pedestrian DP*, cyclist DC*, exit signal DK*, unparsed names)."""
    els = layout.get("elements") or []
    heads = [e for e in els if e.get("type") == "SignalGroup" and e.get("element", "").startswith(CAR_SIGNALS)]
    ref = heads or els
    if not ref:
        return {}, {}, []
    cx = sum(e["position"]["x"] for e in ref) / len(ref)
    cy = sum(e["position"]["y"] for e in ref) / len(ref)
    groups, ids, skipped = defaultdict(list), defaultdict(set), []
    for e in els:
        if e.get("type") != "Detector":
            continue
        m = VEHICLE.match(e.get("name") or "")
        if not m:
            skipped.append(e.get("name"))
            continue
        g = (m.group(1) + m.group(2)).upper()
        groups[g].append((e["position"]["x"] - cx, cy - e["position"]["y"]))
        if e.get("no") is not None:
            ids[g].add(e["no"])
    return dict(groups), {g: sorted(v) for g, v in ids.items()}, sorted(set(skipped))


def group_bearing(offsets):
    return bearing(sum(x for x, _ in offsets), sum(y for _, y in offsets))


def upstream_point(net, eid, s, dist):
    """Point `dist` metres upstream of position s on edge eid, continuing onto the straightest predecessor."""
    while dist > s:
        dist -= s
        h = net.heading_at(eid, 0)
        preds = [p for p in net.into[net.edges[eid]["from"]]
                 if net.edges[p]["passenger"] and net.edges[p]["from"] != net.edges[eid]["to"]]
        if not preds:
            return net.point_at(eid, 0)
        eid = min(preds, key=lambda p: (angle_diff(net.heading_at(p, net.length(p)), h), p))
        s = net.length(eid)
    return net.point_at(eid, s - dist)


def nearest_tls(net, x, y):
    best = min(((math.hypot(n["x"] - x, n["y"] - y), nid) for nid, n in net.nodes.items() if n["tl"]),
               default=(math.inf, None))
    return best[0], best[1]


def approaches(net, cx, cy, tl):
    """[(edge, bearing of its upstream point from the junction centre)] for passenger edges entering the junction
    (edges into its nodes from outside or, at a mid-block crossing without a node, edges passing it), and the
    centre."""
    if tl:
        nodes = {nid for nid, n in net.nodes.items()
                 if n["tl"] == tl and math.hypot(n["x"] - cx, n["y"] - cy) <= JUNCTION_RADIUS}
    else:
        nodes = {nid for nid, n in net.nodes.items() if math.hypot(n["x"] - cx, n["y"] - cy) <= NODE_RADIUS
                 and len(net.into[nid]) + len(net.out[nid]) >= 3}
    if nodes:
        x0 = sum(net.nodes[n]["x"] for n in nodes) / len(nodes)
        y0 = sum(net.nodes[n]["y"] for n in nodes) / len(nodes)
        cands = [e for n in nodes for e in net.into[n]
                 if net.edges[e]["passenger"] and net.edges[e]["from"] not in nodes]
        snaps = [(e, net.length(e)) for e in cands]
    else:
        x0, y0 = cx, cy
        snaps = [(s.edge, s.s) for s in net.near(cx, cy, NODE_RADIUS) if 1 < s.s < net.length(s.edge) - 1]
    out = []
    for e, s in sorted(snaps):
        ux, uy = upstream_point(net, e, s, UPSTREAM)
        out.append((e, bearing(ux - x0, uy - y0)))
    return out, (x0, y0)


def arm_point(x0, y0, b):
    """Estimated detector position: DETECTOR_OFFSET metres from the junction centre along bearing b."""
    return x0 + DETECTOR_OFFSET * math.sin(math.radians(b)), y0 + DETECTOR_OFFSET * math.cos(math.radians(b))


def pick_arm(net, b, arms):
    """(edge, heading error, None) for the approach a group bearing points to, or (None, error, reason)."""
    ranked = sorted((angle_diff(b, ab), e) for e, ab in arms)
    if not ranked or ranked[0][0] >= MAX_HEADING:
        err = ranked[0][0] if ranked else None
        return None, err, (f"Rameno míří na {b:.0f}° ({compass(b)}); " + (
            f"nejbližší vjezd v síti se odchyluje o {err:.0f}° (limit {MAX_HEADING}°)." if ranked
            else "u řadiče není v síti žádná vjezdová hrana."))
    close = [(d, e) for d, e in ranked if d <= ranked[0][0] + TIE and d < MAX_HEADING]
    names = {net.edges[e]["name"] for _, e in close} - {None}
    if len(names) > 1:  # two named roads in nearly the same direction: the arm is ambiguous
        return None, ranked[0][0], (f"Rameno míří na {b:.0f}° ({compass(b)}) mezi dvě silnice "
                                    f"({', '.join(sorted(names))}); nelze určit, kterou měří.")
    # one road: prefer its main carriageway over slip lanes and unnamed parallel edges
    d, e = max(close, key=lambda c: (net.edges[c[1]]["priority"], net.edges[c[1]]["lanes"], -c[0], c[1]))
    return e, d, None


def match_controller(net, item, layout, osm_signals):
    """Controller record, its approach sensors (PLAN.md format plus `detectors`, the detector ids aggregated) and
    the names of the detectors that are not vehicle detectors."""
    lon, lat = item["position"]["coordinates"]
    x, y = net.xy(lon, lat)
    dist, node = nearest_tls(net, x, y)
    tl = net.nodes[node]["tl"] if dist <= TLS_RADIUS else None
    status = item.get("operatingStatus")
    reasons = []
    if not tl:
        osm = min(((math.hypot(ox - x, oy - y), oid) for oid, ox, oy in osm_signals), default=(math.inf, None))
        reasons.append(f"Nejbližší SSZ v síti je {dist:.0f} m daleko (limit {TLS_RADIUS} m). " + (
            f"OSM má světelné signály {osm[0]:.0f} m od řadiče (uzel {osm[1]}), netconvert z nich SSZ nevytvořil."
            if osm[0] <= TLS_RADIUS else f"OSM nemá světelné signály do {TLS_RADIUS} m od řadiče."))
    if status != "Active":
        reasons.append(f"Řadič je v Invipo veden jako {status}.")
    ctrl = {"id": item["id"], "name": item.get("name"), "lon": lon, "lat": lat, "tls": tl,
            "distanceM": round(dist, 1) if tl else None, "status": "matched" if tl else "rejected",
            "reason": " ".join(reasons) or None}

    groups, ids, skipped = vehicle_groups(layout)
    arms, (x0, y0) = approaches(net, x, y, tl)
    unreliable = UNRELIABLE.get(short(item.get("name")))
    sensors, per_edge = [], defaultdict(list)
    for g in sorted(groups):
        b = group_bearing(groups[g])
        edge, err, reason = pick_arm(net, b, arms)
        if status != "Active":
            reason = f"Řadič je v Invipo veden jako {status} (duplicitní nebo vyřazený záznam)."
        elif unreliable:
            reason = unreliable
        if reason:
            plon, plat = net.lonlat(*arm_point(x0, y0, b))
            sensors.append({"id": f"invipo:{item['id']}:{g}", "source": "invipo", "kind": "approach",
                            "name": f"{item.get('name')} · skupina {g} ({compass(b)})", "lon": plon, "lat": plat,
                            "controller": item["id"], "status": "rejected", "reason": reason, "edges": [],
                            "snap": None, "coverage": None, "detectors": ids.get(g, [])})
        else:
            per_edge[edge].append((g, b, err))
    for edge, tagged in sorted(per_edge.items()):
        gs = [g for g, _, _ in tagged]
        b = bearing(sum(math.sin(math.radians(b)) for _, b, _ in tagged),
                    sum(math.cos(math.radians(b)) for _, b, _ in tagged))
        px, py = arm_point(x0, y0, b)
        snap = net.snap(edge, px, py)
        sensors.append({
            "id": f"invipo:{item['id']}:{'+'.join(gs)}", "source": "invipo", "kind": "approach",
            "name": f"{item.get('name')} · vjezd {net.edges[edge]['name'] or 'bez názvu'} ({compass(b)})",
            "lon": net.lonlat(px, py)[0], "lat": net.lonlat(px, py)[1], "controller": item["id"],
            "status": "matched", "reason": None, "edges": [edge],
            "snap": {"lon": net.lonlat(snap.x, snap.y)[0], "lat": net.lonlat(snap.x, snap.y)[1],
                     "distanceM": round(snap.dist, 1), "headingErrorDeg": round(max(e for _, _, e in tagged), 1)},
            "coverage": None, "detectors": sorted({i for g in gs for i in ids.get(g, [])})})
    return ctrl, sensors, skipped
