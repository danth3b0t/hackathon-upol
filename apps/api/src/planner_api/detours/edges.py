"""SUMO edge ids → closure pieces with exact OSM geometry in travel direction.

SUMO ids embed the OSM way id ("123456#2", leading "-" = against the way's direction). network.geojson keeps each edge's
end points but thins its shape by up to 2 m, which can miss Valhalla's edge with 4 × 4 m exclusion squares, so the
shape is taken from the pinned OSM extract: the way's nodes between the nodes nearest to the edge's end points.
"""

import gzip
import json
import logging
import os
import re
import threading
import xml.etree.ElementTree as ET
from functools import cache
from pathlib import Path

from . import config
from .closure import Piece
from .geo import Coord, dist, length

log = logging.getLogger(__name__)

REPO = config.API_ROOT.parents[1]
NETWORK = Path(os.environ.get("NETWORK_GEOJSON", REPO / "apps/sim/public/data/network.geojson"))
OSM = Path(os.environ.get("OSM_EXTRACT", REPO / "apps/sim/pipeline/inputs/osm/olomouc-roads.osm.xml.gz"))
SNAP_M = 15.0
WAY_ID = re.compile(r"-?(\d+)")

_lock = threading.Lock()


class UnknownEdge(KeyError):
    pass


@cache
def _network() -> dict[str, dict]:
    data = json.loads(NETWORK.read_text())
    return {f["properties"]["id"]: {"coords": [tuple(c) for c in f["geometry"]["coordinates"]],
                                    "name": f["properties"].get("name")} for f in data["features"]}


@cache
def _osm() -> dict[str, list[Coord]]:
    nodes: dict[str, Coord] = {}
    ways: dict[str, list[Coord]] = {}
    with gzip.open(OSM) as f:
        for _, el in ET.iterparse(f):
            if el.tag == "node":
                nodes[el.get("id")] = (float(el.get("lon")), float(el.get("lat")))
            elif el.tag == "way":
                ways[el.get("id")] = [nodes[n.get("ref")] for n in el.iter("nd") if n.get("ref") in nodes]
                el.clear()
    return ways


def _clip(way: list[Coord], sumo: list[Coord]) -> list[Coord] | None:
    """Way nodes from the one nearest the edge start to the one nearest its end (either order), choosing among
    equally near nodes (closed ways) the slice whose length best matches the SUMO edge."""
    a, b = sumo[0], sumo[-1]
    da = [dist(a, w) for w in way]
    db = [dist(b, w) for w in way]
    if min(da) > SNAP_M or min(db) > SNAP_M:
        return None
    ia = [i for i, d in enumerate(da) if d <= min(da) + 0.5]
    ib = [j for j, d in enumerate(db) if d <= min(db) + 0.5]
    target = length(sumo)
    best = None
    for i in ia:
        for j in ib:
            if i == j:
                continue
            sl = way[i:j + 1] if i < j else way[j:i + 1][::-1]
            err = abs(length(sl) - target)
            if best is None or err < best[0]:
                best = (err, sl)
    if best is None or best[0] > max(10.0, 0.25 * target):
        return None
    return best[1]


def geometry(edge_id: str) -> list[Coord]:
    """Travel-direction geometry of a SUMO edge (OSM nodes; falls back to the network.geojson shape)."""
    with _lock:
        net, ways = _network(), _osm()
    e = net.get(edge_id)
    if e is None:
        raise UnknownEdge(edge_id)
    m = WAY_ID.match(edge_id)
    way = ways.get(m.group(1)) if m else None
    clipped = _clip(way, e["coords"]) if way and len(way) >= 2 else None
    if clipped is None:
        log.info("edge %s: no OSM way match, using the network shape", edge_id)
        return e["coords"]
    return clipped


def twin(edge_id: str) -> str:
    return edge_id[1:] if edge_id.startswith("-") else "-" + edge_id


def pieces(edge_ids: list[str]) -> list[Piece]:
    """One piece per selected edge; one-way unless its opposite edge is selected too (then the two directed copies
    merge into one two-way piece, see closure.normalise)."""
    with _lock:
        net = _network()
    selected = set(edge_ids)
    out = []
    for eid in dict.fromkeys(edge_ids):
        coords = geometry(eid)
        out.append(Piece(tuple((round(x, 6), round(y, 6)) for x, y in coords), net[eid]["name"],
                         twin(eid) not in selected))
    return out
