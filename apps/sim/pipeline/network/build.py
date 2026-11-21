"""netconvert import of the pinned OSM extract plus the patches under inputs/net-patches/ (see its README).

Signals at Invipo controllers: --tls.discard-simple drops OSM signals on straight roads (signalised pedestrian
crossings), and --tls.set cannot restore them because it is applied after --geometry.remove has deleted those nodes.
So when a controller with OSM signals within TLS_RADIUS has no SUMO TLS there, a second import marks those signal
nodes as traffic lights in a generated plain-XML node file, which netconvert loads after discarding.

Vehicle-access tags: see access.py (access.osm.xml and access.typ.xml, generated per build).

  <out>/net.net.xml      the SUMO network
  <out>/access.{osm,typ}.xml         restricted ways and their compound types (only when needed)
  <out>/controller-signals.nod.xml   the generated node file (only when needed)
  <out>/netconvert.log   every warning, unaggregated (the audit locates them)
  <out>/geo.{nod,edg,con,tll}.xml   the same network as plain XML in WGS84 (no pyproj needed for the map export)
"""
import hashlib
import math
import re
import xml.etree.ElementTree as ET
from pathlib import Path

import sumo

from bottleneck import BIN, run

from . import INPUTS, open_osm
from . import access

PATCHES = INPUTS / "net-patches"
TYPEMAPS = [Path(sumo.SUMO_HOME) / "data" / "typemap" / t
            for t in ("osmNetconvert.typ.xml", "osmNetconvertUrbanDe.typ.xml")]  # urban defaults: 50 km/h
OPTIONS = [
    # recommended OSM import (sumo.dlr.de/docs/Networks/Import/OpenStreetMap.html)
    "--geometry.remove", "--ramps.guess", "--junctions.join",
    "--tls.guess-signals", "--tls.discard-simple", "--tls.join", "--tls.default-type", "actuated",
    "--tls.guess-signals.slack", "1",  # one unsignalled arm (e.g. a tram crossing) still forms the junction TLS
    "--osm.turn-lanes",  # turn arrows guide lane-to-lane connections
    "--osm.lane-access",  # bus lanes
    "--edges.join-tram-dist", "1.6",  # tracks mapped on the carriageway become shared lanes (docs: 1-2 m)
    "--remove-edges.isolated",
    "--output.street-names",
    "--output.original-names",  # lane param origId lists every OSM way merged into the edge (access audit)
    "--aggregate-warnings", "-1",
]
TLS_RADIUS = 30  # m, controller -> SUMO TLS junction (workstream C's match radius)
M_PER_DEG = 111_320
PATCH_KINDS = (("--node-files", "nod"), ("--edge-files", "edg"), ("--connection-files", "con"),
               ("--tllogic-files", "tll"))


def osm_elements(path):
    """{node id: (lat, lon)} and {way id: [node ids]} as written in the file."""
    nodes, ways = {}, {}
    with open_osm(path) as f:
        for _, el in ET.iterparse(f):
            if el.tag == "node":
                nodes[el.get("id")] = (el.get("lat"), el.get("lon"))
            elif el.tag == "way":
                ways[el.get("id")] = [nd.get("ref") for nd in el.iter("nd")]
    return nodes, ways


def patches(patch_dir, osm):
    """Patch sets in name order, each with a one-line <name>.reason.txt: <name>.osm.xml replaces whole ways of the
    extract (netconvert keeps the first definition of a way, so these load first) and carries copies of their nodes,
    as netconvert needs nodes in every OSM file; only way tags may differ. <name>.{nod,edg,con,tll}.xml come from
    netdiff.py -i."""
    names = sorted({p.name.split(".")[0] for p in patch_dir.glob("*.xml")})
    reasons = {}
    for n in names:
        reason = patch_dir / f"{n}.reason.txt"
        lines = reason.read_text().strip().splitlines() if reason.exists() else []
        if len(lines) != 1:
            raise RuntimeError(f"patch {n} needs a one-line reason in {reason}")
        reasons[n] = lines[0]
    osm_patches = [patch_dir / f"{n}.osm.xml" for n in names if (patch_dir / f"{n}.osm.xml").exists()]
    base_nodes, base_ways = osm_elements(osm) if osm_patches else ({}, {})
    for p in osm_patches:
        nodes, ways = osm_elements(p)
        if {el.tag for el in ET.parse(p).getroot()} != {"node", "way"}:
            raise RuntimeError(f"{p} must contain ways and their nodes only")
        for nid, ll in nodes.items():
            if base_nodes.get(nid) != ll:
                raise RuntimeError(f"{p}: node {nid} differs from the extract")
        for wid, nds in ways.items():
            if base_ways.get(wid) != nds:
                raise RuntimeError(f"{p}: way {wid} is not in the extract with the same nodes")
    files = {opt: [patch_dir / f"{n}.{kind}.xml" for n in names if (patch_dir / f"{n}.{kind}.xml").exists()]
             for opt, kind in PATCH_KINDS}
    return osm_patches, files, reasons


def metres(a, b):
    """Distance between two lon/lat points on a local equirectangular plane."""
    return math.hypot((a[0] - b[0]) * M_PER_DEG * math.cos(math.radians(a[1])), (a[1] - b[1]) * M_PER_DEG)


def road_signals(osm):
    """{OSM node id: (lon, lat)} of traffic signal nodes on the extract's roads (tram signals excluded)."""
    signals, road = {}, set()
    with open_osm(osm) as f:
        for _, el in ET.iterparse(f):
            if el.tag == "node":
                tags = {t.get("k"): t.get("v") for t in el.iter("tag")}
                if tags.get("highway") == "traffic_signals" or tags.get("crossing") == "traffic_signals":
                    signals[el.get("id")] = (float(el.get("lon")), float(el.get("lat")))
            elif el.tag == "way" and any(t.get("k") == "highway" for t in el.iter("tag")):
                road.update(nd.get("ref") for nd in el.iter("nd"))
            if el.tag in ("node", "way", "relation"):
                el.clear()
    return {n: p for n, p in signals.items() if n in road}


def tls_points(d):
    """lon/lat of the signalised junctions in <d>/geo.nod.xml."""
    return [(float(n.get("x")), float(n.get("y"))) for n in ET.parse(d / "geo.nod.xml").getroot().iter("node")
            if n.get("type", "").startswith("traffic_light")]


def controller_signals(controllers, signals, tls):
    """[(controller, OSM signal ids within TLS_RADIUS, has a SUMO TLS within TLS_RADIUS)]."""
    out = []
    for c in controllers:
        at = (c["lon"], c["lat"])
        near = sorted(n for n, p in signals.items() if metres(at, p) <= TLS_RADIUS)
        out.append((c, near, any(metres(at, p) <= TLS_RADIUS for p in tls)))
    return out


def build(osm, out, patch_dir=PATCHES, controllers=()):
    """The network in <out>; returns its path, the applied patches and the OSM signal nodes forced to be TLS."""
    out.mkdir(parents=True, exist_ok=True)
    osm_patches, files, reasons = patches(patch_dir, osm)
    overrides, typemap = access.write(osm, out, TYPEMAPS)

    def convert():
        cmd = [BIN / "netconvert", "--osm-files", ",".join(map(str, [*osm_patches, *overrides, osm])),
               "--type-files", ",".join(map(str, [*TYPEMAPS, *typemap])), *OPTIONS,
               *(a for opt, fs in files.items() if fs for a in (opt, ",".join(map(str, fs)))),
               "--error-log", "netconvert.log", "-o", "net.net.xml"]
        run(cmd, out)
        run([BIN / "netconvert", "-s", "net.net.xml", "--plain-output-prefix", "geo", "--proj.plain-geo"], out)

    convert()
    forced = sorted({n for _, near, ok in controller_signals(controllers, road_signals(osm), tls_points(out))
                     if not ok for n in near}, key=int)
    if forced:
        nod = out / "controller-signals.nod.xml"
        nod.write_text("<nodes>\n" + "".join(f'    <node id="{n}" type="traffic_light"/>\n' for n in forced)
                       + "</nodes>\n")
        files["--node-files"].append(nod)
        convert()
    return out / "net.net.xml", reasons, forced


def digest(net):
    """SHA-256 of the network without netconvert's leading comment (generation time and the command line)."""
    data = re.sub(rb"<!-- generated on .*?-->", b"", net.read_bytes(), count=1, flags=re.S)
    return hashlib.sha256(data).hexdigest()
