"""Counted road sections given as polylines (Telraam segments, ŘSD census sections) -> one directed edge per direction.

Both sources count both directions. A section is matched at its most central point where the network follows it:
candidates within SNAP_MAX whose local direction is within MAX_HEADING of the section (forward) or of its reverse
(backward), ranked by their mean distance to the section over ±40 m. A street that crosses or passes under the
section near that point drifts away; samples beyond an edge's ends are not counted, so short edges are not penalised.
Some census sections trace one carriageway out and the other back: they are matched in the middle of the outbound
leg, the backward direction against the return leg.
"""
import math

from .net import angle_diff, bearing

SNAP_MAX = 20  # metres from the section point to the edge (dual carriageways: 10-13 m off the census axis)
MAX_HEADING = 30
FOLLOW_MAX = 15  # mean distance between the section and a matched edge over the samples
STEP = 25  # spacing of the points tried outward from the middle of the section
OFFSETS = (-40, -20, 0, 20, 40)
RETURN_M = 40  # a return leg closer than this to the point is the other carriageway of the same section


class Line:
    def __init__(self, pts):
        self.pts = pts
        self.cum = [0.0]
        for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
            self.cum.append(self.cum[-1] + math.hypot(x2 - x1, y2 - y1))
        self.length = self.cum[-1]

    def at(self, t):
        t = min(max(t, 0.0), self.length)
        for (x1, y1), (x2, y2), c1, c2 in zip(self.pts, self.pts[1:], self.cum, self.cum[1:]):
            if t <= c2 and c2 > c1:
                f = (t - c1) / (c2 - c1)
                return x1 + f * (x2 - x1), y1 + f * (y2 - y1)
        return self.pts[-1]

    def heading(self, t, window=10.0):
        (x1, y1), (x2, y2) = self.at(t - window), self.at(t + window)
        return bearing(x2 - x1, y2 - y1)


def follow(net, eid, samples):
    """Mean distance from the samples to the edge, counting only samples that project inside the edge."""
    snaps = [net.snap(eid, x, y) for x, y in samples]
    inner = [s.dist for s in snaps if 0 < s.s < net.length(eid)] or [min(s.dist for s in snaps)]
    return sum(inner) / len(inner)


def return_leg(line, t):
    """Position where the section runs back past point t in the opposite direction (some census sections trace
    one carriageway out and the other back), or None."""
    x, y = line.at(t)
    back = (line.heading(t) + 180) % 360
    found = [(math.hypot(px - x, py - y), s) for s in range(0, int(line.length) + 1, 5)
             if abs(s - t) > 2 * RETURN_M and angle_diff(line.heading(s), back) < MAX_HEADING
             for px, py in [line.at(s)] if math.hypot(px - x, py - y) < RETURN_M]
    return min(found)[1] if found else None


def match_at(net, line, t, classes):
    """{'fwd'|'bwd': (follow, snap, heading error)}: the best edge per direction at position t (the backward
    direction on the return leg if the section has one), and the edges within SNAP_MAX of t."""
    back = return_leg(line, t)
    legs = {"fwd": (t, line.heading(t)),
            "bwd": (back, line.heading(back)) if back is not None else (t, (line.heading(t) + 180) % 360)}
    best = {}
    for side, (at, ref) in legs.items():
        samples = [line.at(at + o) for o in OFFSETS]
        for s in net.near(*line.at(at), SNAP_MAX):
            err = angle_diff(s.heading, ref)
            if (classes and net.edges[s.edge]["cls"] not in classes) or err >= MAX_HEADING:
                continue
            f = follow(net, s.edge, samples)
            if f <= FOLLOW_MAX and (side not in best or (f, s.edge) < (best[side][0], best[side][1].edge)):
                best[side] = (f, s, err)
    return best, net.near(*line.at(t), SNAP_MAX)


def nearest_distance(net, x, y):
    for r in (100, 300, 1000, 3000):
        if found := net.near(x, y, r):
            return f"{found[0].dist:.0f} m"
    return "přes 3 km"


def match_line(net, pts, classes=None):
    """Polyline in local metres -> {point, snaps (fwd, bwd), headingError} or {point, reason}. `classes`: road
    classes an edge may have (None: any)."""
    line = Line(pts)
    mid = line.length / 2
    if return_leg(line, line.length / 4) is not None:  # out and back: the middle of the outbound leg
        mid = line.length / 4
    ts = [mid] + [mid + sign * k * STEP for k in range(1, int(mid // STEP) + 1) for sign in (-1, 1)]
    one_side = wrong_class = None
    any_near = False
    for t in ts:
        best, near = match_at(net, line, t, classes)
        any_near |= bool(near)
        if classes and wrong_class is None and any(net.edges[s.edge]["cls"] not in classes for s in near):
            wrong_class = next(s for s in near if net.edges[s.edge]["cls"] not in classes)
        if len(best) == 2 and best["fwd"][1].edge != best["bwd"][1].edge:
            return {"point": line.at(t), "snaps": [best["fwd"][1], best["bwd"][1]],
                    "headingError": max(best["fwd"][2], best["bwd"][2])}
        if best and one_side is None:
            one_side = next(iter(best.values()))[1]
    mx, my = line.at(mid)
    if one_side:
        e = net.edges[one_side.edge]
        reason = (f"V síti je podél úseku jen jeden směr (hrana {one_side.edge}, {e['name'] or 'bez názvu'}); "
                  f"protisměr do {SNAP_MAX} m chybí, sčítání ale platí pro oba směry.")
    elif wrong_class:
        e = net.edges[wrong_class.edge]
        reason = (f"Podél úseku vede jen místní komunikace ({e['name'] or 'bez názvu'}, {e['cls']}), ne silnice "
                  "sčítaná ŘSD; síť sčítanou silnici v tomto místě nemá.")
    elif any_near:
        reason = (f"Hrany do {SNAP_MAX} m nesledují úsek (směr se liší o ≥ {MAX_HEADING}° nebo průměrná vzdálenost "
                  f"> {FOLLOW_MAX} m).")
    else:
        reason = (f"Do {SNAP_MAX} m od úseku není žádná hrana sítě pro osobní auta (od středu úseku nejbližší "
                  f"{nearest_distance(net, mx, my)}); úsek leží mimo modelovanou síť nebo na cestě, kterou síť "
                  "neobsahuje.")
    return {"point": (mx, my), "reason": reason}
