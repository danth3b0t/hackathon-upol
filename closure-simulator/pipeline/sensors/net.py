"""The built SUMO network on a local metric plane, for snapping points and polylines to directed passenger edges.

Reads netconvert's plain-geo output (geo.nod.xml, geo.edg.xml in WGS84): pyproj is not installed, so sumolib cannot
convert lon/lat. Distances and bearings use an equirectangular plane around ORIGIN (scale error < 0.3 % within
20 km of it). Bearings are compass degrees: 0 = north, clockwise.
"""
import math
import xml.etree.ElementTree as ET
from collections import defaultdict
from dataclasses import dataclass

M_PER_DEG = 111_320
ORIGIN = (17.25, 49.59)
CELL = 50.0  # spatial grid cell, metres


def bearing(dx, dy):
    return math.degrees(math.atan2(dx, dy)) % 360


def angle_diff(a, b):
    return abs((a - b + 180) % 360 - 180)


def allows_passenger(edge):
    """Any lane open to passenger cars; a lane's own allow/disallow replaces the edge's."""
    for lane in edge.findall("lane") or [edge]:
        src = lane if ("allow" in lane.attrib or "disallow" in lane.attrib) else edge
        allow, disallow = src.get("allow"), src.get("disallow")
        if ((allow is None or {"passenger", "all"} & set(allow.split()))
                and (disallow is None or not {"passenger", "all"} & set(disallow.split()))):
            return True
    return False


@dataclass
class Snap:
    edge: str
    dist: float
    s: float  # metres along the edge
    x: float
    y: float
    heading: float  # local edge bearing at the snap point


class Net:
    def __init__(self, nodes, edges):
        """nodes {id: {x, y, tl}}, edges {id: {from, to, name, cls, lanes, priority, passenger, pts}}; x/y in metres
        on the local plane."""
        self.nodes, self.edges = nodes, edges
        self.kx = M_PER_DEG * math.cos(math.radians(ORIGIN[1]))
        self.grid = defaultdict(set)
        self.into, self.out = defaultdict(list), defaultdict(list)
        for eid, e in edges.items():
            e["cum"] = [0.0]
            for (x1, y1), (x2, y2) in zip(e["pts"], e["pts"][1:]):
                e["cum"].append(e["cum"][-1] + math.hypot(x2 - x1, y2 - y1))
                for i in range(int(min(x1, x2) // CELL), int(max(x1, x2) // CELL) + 1):
                    for j in range(int(min(y1, y2) // CELL), int(max(y1, y2) // CELL) + 1):
                        self.grid[i, j].add(eid)
            self.into[e["to"]].append(eid)
            self.out[e["from"]].append(eid)

    @classmethod
    def load(cls, d):
        """Network from <d>/geo.{nod,edg}.xml."""
        kx = M_PER_DEG * math.cos(math.radians(ORIGIN[1]))

        def xy(lon, lat):
            return (float(lon) - ORIGIN[0]) * kx, (float(lat) - ORIGIN[1]) * M_PER_DEG

        nodes = {}
        for n in ET.parse(d / "geo.nod.xml").getroot().iter("node"):
            x, y = xy(n.get("x"), n.get("y"))
            nodes[n.get("id")] = {"x": x, "y": y, "tl": n.get("tl")}
        edges = {}
        for e in ET.parse(d / "geo.edg.xml").getroot().iter("edge"):
            ends = [nodes[e.get("from")], nodes[e.get("to")]]
            pts = ([xy(*p.split(",")) for p in e.get("shape").split()] if e.get("shape")
                   else [(n["x"], n["y"]) for n in ends])
            edges[e.get("id")] = {
                "from": e.get("from"), "to": e.get("to"), "name": e.get("name"),
                "cls": e.get("type", "").split("|")[0].split(".", 1)[-1], "lanes": int(e.get("numLanes", 1)),
                "priority": int(e.get("priority", -1)), "passenger": allows_passenger(e), "pts": pts}
        return cls(nodes, edges)

    def xy(self, lon, lat):
        return (lon - ORIGIN[0]) * self.kx, (lat - ORIGIN[1]) * M_PER_DEG

    def lonlat(self, x, y):
        return round(x / self.kx + ORIGIN[0], 6), round(y / M_PER_DEG + ORIGIN[1], 6)

    def length(self, eid):
        return self.edges[eid]["cum"][-1]

    def point_at(self, eid, s):
        e = self.edges[eid]
        s = min(max(s, 0.0), e["cum"][-1])
        for (x1, y1), (x2, y2), c1, c2 in zip(e["pts"], e["pts"][1:], e["cum"], e["cum"][1:]):
            if s <= c2 and c2 > c1:
                f = (s - c1) / (c2 - c1)
                return x1 + f * (x2 - x1), y1 + f * (y2 - y1)
        return e["pts"][-1]

    def heading_at(self, eid, s, window=10.0):
        (x1, y1), (x2, y2) = self.point_at(eid, s - window), self.point_at(eid, s + window)
        return bearing(x2 - x1, y2 - y1)

    def snap(self, eid, x, y):
        best = None
        e = self.edges[eid]
        for (x1, y1), (x2, y2), c1 in zip(e["pts"], e["pts"][1:], e["cum"]):
            dx, dy = x2 - x1, y2 - y1
            seg2 = dx * dx + dy * dy
            f = 0.0 if seg2 == 0 else min(1.0, max(0.0, ((x - x1) * dx + (y - y1) * dy) / seg2))
            px, py = x1 + f * dx, y1 + f * dy
            d = math.hypot(x - px, y - py)
            if best is None or d < best[0]:
                best = (d, c1 + f * math.sqrt(seg2), px, py)
        d, s, px, py = best
        return Snap(eid, d, s, px, py, self.heading_at(eid, s))

    def near(self, x, y, radius, passenger=True):
        """Snaps of every (passenger) edge within `radius` metres, nearest first."""
        found = set()
        for i in range(int((x - radius) // CELL), int((x + radius) // CELL) + 1):
            for j in range(int((y - radius) // CELL), int((y + radius) // CELL) + 1):
                found |= self.grid.get((i, j), set())
        snaps = [self.snap(e, x, y) for e in found if self.edges[e]["passenger"] or not passenger]
        return sorted((s for s in snaps if s.dist <= radius), key=lambda s: (s.dist, s.edge))

    def opposite(self, eid):
        """Edges running from this edge's end node back to its start node (the other direction of the road)."""
        e = self.edges[eid]
        return [o for o in self.out[e["to"]] if self.edges[o]["to"] == e["from"] and self.edges[o]["passenger"]]

    def linked(self, core):
        """Passenger edges in `core` or joined to it by a directed path: border gateways that only feed the core
        or only drain it still carry modelled traffic."""
        def walk(step):
            seen, todo = set(core), list(core)
            while todo:
                for n in step(todo.pop()):
                    if n not in seen and self.edges[n]["passenger"]:
                        seen.add(n)
                        todo.append(n)
            return seen
        return (walk(lambda e: self.out[self.edges[e]["to"]])
                | walk(lambda e: self.into[self.edges[e]["from"]]))
