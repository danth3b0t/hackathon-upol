"""Pinned open inputs under pipeline/inputs/demand/, hashes in lock.json; raw responses cached in data/raw/demand/.

  microzones.geojson        61 Olomouc microzones (KGI UP / olomouc.digital, ArcGIS layer v2), WGS84, all indicators
  commuting-olomouc.csv     ČSÚ SLDB 2021 commuting between municipalities, rows to or from Olomouc (500496)
  municipalities.tsv        OSM admin_level 8 relations (centre of the bounding box) for the municipalities above
  villages.json             admin centres (OSM admin_centre node) of the municipalities touching the network extract
  routes.json               OSRM car route from each municipality with >= MIN_ROUTED daily commuters to the city
                            centre: length, duration and the stretch where it enters the network extract
  params.json               hand-transcribed survey and literature values, each with its source (not fetched)

A pinned file whose hash differs from the lock is refused. A missing one is rebuilt from the raw cache, fetching
what is missing unless offline.
"""
import csv
import hashlib
import io
import json
import sys
from datetime import UTC, datetime
from urllib.parse import quote

from archive.common import Client

from . import INPUTS, NETWORK_LOCK, RAW
from .zones import metres

LOCK = INPUTS / "lock.json"
OLOMOUC = "500496"
MICROZONES = ("https://services1.arcgis.com/AGrMjSBR7fxJYLfU/arcgis/rest/services/Agregace_hotovo_v2_gdb/"
              "FeatureServer/2/query?where=1%3D1&outFields=*&outSR=4326&orderByFields=OBJECTID&f=geojson")
MICROZONES_ITEM = "https://www.arcgis.com/home/item.html?id=2e8b95151fd04363ad3df2a31062fc44"
COMMUTING = "https://csu.gov.cz/docs/107508/4dbdab3b-905c-deff-4cfa-e4828a6fa2de/dojizdka_obce.csv"
COMMUTING_DATASET = ("https://data.gov.cz/datová-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F"
                     "00025593%2F1fde1d5e15b699c2618af512e4826dc7")
OVERPASS = "https://overpass-api.de/api/interpreter"
MUNICIPALITIES_QUERY = ('[out:csv(::id,::lat,::lon,ref,name;true;"\\t")][timeout:180];'
                        'area["ISO3166-1"="CZ"][admin_level=2]->.cz;'
                        'rel(area.cz)[boundary=administrative][admin_level=8];out center;')
VILLAGES_QUERY = ('[out:json][timeout:120];rel[boundary=administrative][admin_level=8]({});'
                  'foreach->.r(.r out tags;node(r.r:"admin_centre");out;);')
OSRM = "https://router.project-osrm.org/route/v1/driving/{},{};{},{}?overview=full&geometries=geojson"
CENTRE = (17.25105, 49.59382)  # Horní náměstí, Olomouc
MIN_ROUTED = 5  # daily commuters (both directions); smaller flows take the gateway of the nearest routed municipality
APPROACH_BEFORE_M = 5000  # route kept before its first point inside the extract ...
APPROACH_AFTER_M = 1000  # ... and after it (gateway nodes sit up to a few hundred metres either side of the bbox)
LICENCES = {
    "microzones.geojson": "Public ArcGIS item of KGI UP (owner jakub.konicek1), listed by olomouc.digital as open "
                          "data of the hackathon (data index entries 03/07); no licence text on the item",
    "commuting-olomouc.csv": "ČSÚ open data: not copyrighted, no database right, no personal data (NKOD)",
    "municipalities.tsv": "© OpenStreetMap contributors, ODbL 1.0",
    "villages.json": "© OpenStreetMap contributors, ODbL 1.0",
    "routes.json": "Route geometry © OpenStreetMap contributors (ODbL), routed by the public OSRM demo server",
}


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def now():
    return datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def bbox():
    """South, west, north, east of the network extract (pipeline/inputs/network.lock.json)."""
    return tuple(float(v) for v in json.loads(NETWORK_LOCK.read_text())["area"]["bbox"].split(","))


def in_bbox(lon, lat, box):
    s, w, n, e = box
    return s <= lat <= n and w <= lon <= e


def microzones(client):
    def check(data):
        d = json.loads(data)
        if len(d.get("features", [])) != 61:
            raise ValueError(f"expected 61 microzones, got {len(d.get('features', []))}")
    return client.get("microzones/v2.geojson", MICROZONES, check=check), {"url": MICROZONES, "item": MICROZONES_ITEM}


def commuting(client):
    """Rows of the national table with Olomouc as residence or destination, header and order as published."""
    def check(data):
        if not data.startswith(b"lokalizace,op_lau1_kod"):
            raise ValueError("unexpected SLDB commuting header")
    raw = client.get("sldb2021/dojizdka_obce.csv.gz", COMMUTING, check=check)
    lines = raw.decode("utf-8").splitlines(keepends=True)
    header = next(csv.reader([lines[0]]))
    i_op, i_doj = header.index("op_obec_kod"), header.index("doj_obec_kod")
    keep = [lines[0]]
    for line in lines[1:]:
        if OLOMOUC in line:  # cheap prefilter; the parsed codes decide
            r = next(csv.reader([line]))
            if OLOMOUC in (r[i_op], r[i_doj]):
                keep.append(line)
    out = "".join(keep).encode()
    return out, {"url": COMMUTING, "dataset": COMMUTING_DATASET, "derivedFrom": {"sha256": sha256(raw),
                                                                                  "bytes": len(raw)},
                 "note": f"{len(keep) - 1} of {len(lines) - 1} rows: op_obec_kod or doj_obec_kod = {OLOMOUC}"}


def commuting_codes(data):
    codes = set()
    for r in csv.DictReader(io.StringIO(data.decode())):
        codes.update((r["op_obec_kod"], r["doj_obec_kod"]))
    return codes - {OLOMOUC, ""}


def municipalities(client, codes):
    url = f"{OVERPASS}?data={quote(MUNICIPALITIES_QUERY)}"

    def check(data):
        if data.count(b"\n") < 6000:
            raise ValueError("Overpass returned fewer than 6,000 Czech municipalities")
    raw = client.get("osm/municipalities.tsv", url, check=check)
    rows = list(csv.reader(io.StringIO(raw.decode()), delimiter="\t"))
    by_code = {}
    for _, lat, lon, ref, name in rows[1:]:
        code = ref[6:] if ref.startswith("CZ") and len(ref) == 12 else None
        if code in codes and lat:
            by_code.setdefault(code, (code, f"{float(lon):.6f}", f"{float(lat):.6f}", name))
    out = "code\tlon\tlat\tname\n" + "".join("\t".join(r) + "\n" for _, r in sorted(by_code.items()))
    return out.encode(), {"url": OVERPASS, "query": MUNICIPALITIES_QUERY,
                          "derivedFrom": {"sha256": sha256(raw), "bytes": len(raw)},
                          "note": f"{len(by_code)} of {len(codes)} commuting municipalities found by ref "
                                  "(CZ + LAU1 + municipality code); position = centre of the relation's bbox"}


def villages(client):
    """[{code, name, lon, lat}] of each admin_level 8 relation intersecting the extract, at its admin_centre node."""
    query = VILLAGES_QUERY.format(",".join(f"{v:.5f}" for v in bbox()))
    url = f"{OVERPASS}?data={quote(query)}"

    def check(data):
        if not json.loads(data).get("elements"):
            raise ValueError("Overpass returned no municipalities around the extract")
    raw = client.get("osm/villages.json", url, check=check)
    out, rel = [], None
    for el in json.loads(raw)["elements"]:  # each relation is followed by its admin centre, if it has one
        if el["type"] == "relation":
            rel = el
        elif rel is not None and rel["tags"].get("ref", "").startswith("CZ"):
            out.append({"code": rel["tags"]["ref"][6:], "name": rel["tags"].get("name"),
                        "lon": round(el["lon"], 6), "lat": round(el["lat"], 6)})
            rel = None
    out.sort(key=lambda v: v["code"])
    text = "[\n" + ",\n".join(json.dumps(v, ensure_ascii=False) for v in out) + "\n]\n"
    return text.encode(), {
        "url": OVERPASS, "query": query, "derivedFrom": {"sha256": sha256(raw), "bytes": len(raw)},
        "note": f"{len(out)} municipalities with an admin_centre node"}


def daily_flows(commuting_csv):
    """{municipality code: daily commuters to + from Olomouc} (SLDB column dojizdka_celkova_denni)."""
    flows = {}
    for r in csv.DictReader(io.StringIO(commuting_csv.decode())):
        if r["lokalizace"] != "1_meziobecni":
            continue
        other = r["op_obec_kod"] if r["doj_obec_kod"] == OLOMOUC else r["doj_obec_kod"]
        flows[other] = flows.get(other, 0) + float(r["dojizdka_celkova_denni"])
    return flows


def approach(coords, box):
    """The route from APPROACH_BEFORE_M before its first point inside the extract to APPROACH_AFTER_M after it;
    None when the route starts inside."""
    first = next((i for i, (lon, lat) in enumerate(coords) if in_bbox(lon, lat, box)), None)
    if first is None:
        raise ValueError("route never enters the extract")
    if first == 0:
        return None
    lo, d = first, 0.0
    while lo > 0 and d < APPROACH_BEFORE_M:
        d += metres(coords[lo - 1], coords[lo])
        lo -= 1
    hi, d = first, 0.0
    while hi < len(coords) - 1 and d < APPROACH_AFTER_M:
        d += metres(coords[hi], coords[hi + 1])
        hi += 1
    return [[round(x, 6), round(y, 6)] for x, y in coords[lo:hi + 1]]


def routes(client, commuting_csv, municipalities_tsv):
    box = bbox()
    flows = daily_flows(commuting_csv)
    places = {r["code"]: r for r in csv.DictReader(io.StringIO(municipalities_tsv.decode()), delimiter="\t")}
    out = {}
    todo = sorted(c for c, f in flows.items() if f >= MIN_ROUTED and c in places)
    for n, code in enumerate(todo, 1):
        lon, lat = float(places[code]["lon"]), float(places[code]["lat"])
        url = OSRM.format(f"{lon:.6f}", f"{lat:.6f}", *CENTRE)

        def check(data):
            if json.loads(data).get("code") != "Ok":
                raise ValueError(f"OSRM: {data[:200]!r}")
        before = client.fetched
        r = json.loads(client.get(f"osrm/{code}.json", url, check=check))["routes"][0]
        if client.fetched > before and n % 25 == 0:
            print(f"  OSRM {n}/{len(todo)}", file=sys.stderr)
        out[code] = {"km": round(r["distance"] / 1000, 2), "min": round(r["duration"] / 60, 1),
                     "approach": approach(r["geometry"]["coordinates"], box)}
    doc = {"centre": list(CENTRE), "bbox": ",".join(f"{v:.5f}" for v in box), "minDailyCommuters": MIN_ROUTED,
           "routes": out}
    return (json.dumps(doc, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n").encode(), {
        "url": OSRM.format("{lon}", "{lat}", *CENTRE),
        "note": f"{len(out)} municipalities with >= {MIN_ROUTED} daily commuters to or from Olomouc; destination "
                "Horní náměstí"}


def pinned(offline=False):
    """Paths of the pinned inputs, verified against lock.json; missing ones are (re)built and locked."""
    lock = json.loads(LOCK.read_text()) if LOCK.exists() else {"files": {}}
    client = Client(raw=RAW, offline=offline, min_interval=1.0)
    files = lock["files"]

    def pin(name, build):
        path = INPUTS / name
        if path.exists():
            data = path.read_bytes()
            if name not in files or files[name]["sha256"] != sha256(data):
                raise RuntimeError(f"{path} does not match {LOCK}; delete it to rebuild from the raw cache")
            return data
        data, meta = build()
        INPUTS.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        files[name] = {"sha256": sha256(data), "bytes": len(data), **meta, "licence": LICENCES[name],
                       "pinned": now()}
        LOCK.write_text(json.dumps(lock, ensure_ascii=False, indent=2) + "\n")
        print(f"pinned {path} ({len(data)} bytes)", file=sys.stderr)
        return data

    pin("microzones.geojson", lambda: microzones(client))
    comm = pin("commuting-olomouc.csv", lambda: commuting(client))
    muni = pin("municipalities.tsv", lambda: municipalities(client, commuting_codes(comm)))
    pin("villages.json", lambda: villages(client))
    pin("routes.json", lambda: routes(client, comm, muni))
    params = INPUTS / "params.json"
    if not params.exists():
        raise FileNotFoundError(f"{params} is hand-written and must exist")
    return {name: INPUTS / name for name in (*files, "params.json")}, lock
