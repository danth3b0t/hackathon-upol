"""OSM vehicle-access tags -> SUMO permissions at import.

netconvert 1.28 reads only access=no, bus and psv (NIImporter_OpenStreetMap), and typemaps never see access keys.
So every road way whose tags bar a vehicle class is copied, with its nodes, into <out>/access.osm.xml with an added
usage=access-<hash> tag; that file loads before the extract, so its definition of the way wins. <out>/access.typ.xml
defines the compound type 'highway.<x>|usage.access-<hash>' with the base type's attributes and those classes
disallowed. netconvert takes a compound type that a typemap defines as it is, before --geometry.remove, so ways with
different permissions are never merged. The copy drops the way's access tag: its effect is in the type, and
netconvert's own access=no handling would also bar classes the way admits explicitly.
"""
import hashlib
import xml.etree.ElementTree as ET
from xml.sax.saxutils import quoteattr

from sumolib.net.lane import SUMO_VEHICLE_CLASSES, get_allowed

from . import open_osm

# SUMO class -> OSM keys from the most to the least specific; the first key present decides
CAR = ("motorcar", "motor_vehicle", "vehicle", "access")
CHAINS = {
    **{c: CAR for c in ("passenger", "private", "evehicle", "hov")},
    "taxi": ("taxi", *CAR),
    "bus": ("bus", "psv", "motor_vehicle", "vehicle", "access"),
    "coach": ("bus", "psv", "motor_vehicle", "vehicle", "access"),
    "delivery": ("goods", "motor_vehicle", "vehicle", "access"),
    "truck": ("hgv", "motor_vehicle", "vehicle", "access"),
    "trailer": ("hgv", "motor_vehicle", "vehicle", "access"),
    "motorcycle": ("motorcycle", "motor_vehicle", "vehicle", "access"),
    "moped": ("moped", "motor_vehicle", "vehicle", "access"),
    "bicycle": ("bicycle", "vehicle", "access"),
}
DENY = {"no", "private", "permit"}  # permit: only with a permit, like private
SERVICE = {"destination", "delivery", "customers"}  # allowed, but only for traffic to the street itself


def decision(tags, chain):
    """'deny', 'service', 'allow' or None (no key of the chain is tagged)."""
    for key in chain:
        if key in tags:
            values = set(tags[key].split(";"))
            return "deny" if values <= DENY else "service" if values <= DENY | SERVICE else "allow"
    return None


def restrictions(osm):
    """{way id: {"tags", "denied" (sorted SUMO classes), "service" (passenger only for access)}} of the extract's road
    ways whose tags bar a class or restrict passenger cars to access traffic."""
    out = {}
    with open_osm(osm) as f:
        for _, el in ET.iterparse(f):
            if el.tag == "way":
                tags = {t.get("k"): t.get("v") for t in el.iter("tag")}
                if "highway" in tags:
                    denied = sorted(c for c, chain in CHAINS.items() if decision(tags, chain) == "deny")
                    service = decision(tags, CAR) == "service"
                    if denied or service:
                        keys = sorted({k for chain in CHAINS.values() for k in chain} & tags.keys())
                        out[el.get("id")] = {"tags": {k: tags[k] for k in keys}, "denied": denied,
                                             "service": service}
            if el.tag in ("node", "way", "relation"):
                el.clear()
    return out


def base_types(typemaps):
    """{type id: attributes} with later typemaps overriding earlier ones attribute by attribute."""
    types = {}
    for path in typemaps:
        for t in ET.parse(path).getroot().iter("type"):
            types.setdefault(t.get("id"), {}).update(t.attrib)
    return types


def write(osm, out, typemaps):
    """Write access.osm.xml and access.typ.xml into out for the ways with denied classes: ([osm file], [typemap]),
    or two empty lists."""
    restricted = {w: r for w, r in restrictions(osm).items() if r["denied"]}
    if not restricted:
        return [], []
    base = base_types(typemaps)
    ways, nodes, types = [], {}, {}
    with open_osm(osm) as f:
        root = ET.parse(f).getroot()
    positions = {n.get("id"): (n.get("lat"), n.get("lon")) for n in root.iter("node")}
    for el in root.iter("way"):
        r = restricted.get(el.get("id"))
        if r is None:
            continue
        tags = {t.get("k"): t.get("v") for t in el.iter("tag") if t.get("k") != "access"}
        usage = "access-" + hashlib.sha256(" ".join(r["denied"]).encode()).hexdigest()[:8]
        tags["usage"] = usage
        highway = f"highway.{tags['highway']}"
        attrs = {k: v for k, v in base[highway].items() if k not in ("id", "allow", "disallow")}
        allowed = get_allowed(base[highway].get("allow"), base[highway].get("disallow")) - set(r["denied"])
        types[f"usage.{usage}"] = {"priority": "0"}
        types[f"{highway}|usage.{usage}"] = {**attrs, "disallow": " ".join(sorted(SUMO_VEHICLE_CLASSES - allowed))}
        refs = [nd.get("ref") for nd in el.iter("nd")]
        nodes.update((n, positions[n]) for n in refs)
        ways.append(f'  <way id="{el.get("id")}">\n' + "".join(f'    <nd ref="{n}"/>\n' for n in refs)
                    + "".join(f"    <tag k={quoteattr(k)} v={quoteattr(v)}/>\n" for k, v in sorted(tags.items()))
                    + "  </way>\n")
    (out / "access.osm.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<osm version="0.6">\n'
        + "".join(f'  <node id="{n}" lat="{lat}" lon="{lon}"/>\n' for n, (lat, lon) in sorted(nodes.items(),
                                                                                             key=lambda i: int(i[0])))
        + "".join(ways) + "</osm>\n")
    (out / "access.typ.xml").write_text(
        "<types>\n" + "".join(f"    <type id={quoteattr(t)} "
                              + " ".join(f"{k}={quoteattr(v)}" for k, v in sorted(a.items())) + "/>\n"
                              for t, a in sorted(types.items())) + "</types>\n")
    return [out / "access.osm.xml"], [out / "access.typ.xml"]
