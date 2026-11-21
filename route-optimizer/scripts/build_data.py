# /// script
# requires-python = ">=3.11"
# dependencies = ["osmnx>=2.0", "scikit-learn", "pandas", "requests", "pdfplumber", "scipy"]
# ///
"""Build public/data/olomouc.json from open data (+ the hackathon Vodafone FileGDB).

Network: OpenStreetMap drive roads (OSMnx). Traffic-signal nodes (OSM highway=traffic_signals and Invipo
controllers) are kept; signal-controlled approaches get saturation flow x green share capacity.

Prior OD (veh/h, weekday 07-08):
- trip ends: Vodafone hourly presence per cadastral area (KU), weekdays 10 Oct - 6 Nov 2022. Residents
  leaving home are expanded per KU by census residents (CSU SLDB 2021) / Vodafone residents, shrunk towards
  the city ratio where Vodafone has few residents; arrivals use the city ratio.
- destinations inside the city: doubly constrained gravity model (Vodafone has no OD inside the city).
- persons -> car drivers by trip type: internal trips 0.34 car share / 1.34 persons per car
  (Olomouc PUMMO 2021 diaries; Cesko v pohybu), trips crossing the city boundary 0.47 drivers/person
  (SLDB 2021 mode shares of origin municipalities weighted by inbound commuters).

Measured counts (scripts/sources_counts.py) are written as stations for calibration / validation.
"""
import json
import math
from collections import Counter, defaultdict
from pathlib import Path

import geopandas as gpd
import networkx as nx
import numpy as np
import osmnx as ox
import requests
from sklearn.cluster import KMeans
from shapely.geometry import Point, shape
from shapely import affinity
from shapely.ops import unary_union

from citymodel import citymodel_links
from sources_counts import Net, enclod_stations, invipo_stations, rsd_stations, signal_positions, telraam_stations

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "olomouc.json"
ox.settings.cache_folder = str(ROOT / "scripts" / ".cache")

ZONES_URL = (
    "https://services1.arcgis.com/AGrMjSBR7fxJYLfU/arcgis/rest/services/Agregace_hotovo_v2_gdb/"
    "FeatureServer/2/query?where=1%3D1&outFields=id,name,PopGrid_Nocni,PopGrid_Denni&outSR=4326&f=geojson"
)
CENSUS_KU = "https://geodata.csu.gov.cz/server/rest/services/IRSO/MapServer/24/query"
VODAFONE_GDB = ROOT / "vodafone-extracted" / "Vodafone" / "Vodafone_OLKR.gdb"
VODAFONE_PERIOD = "20221010_20221106"  # autumn weekdays, closest in season to the counts
VODAFONE_MOVES = "OLKR_20221010_20221106_C"
OLOMOUC_KOD = 500496
WEEKDAYS = ("d1", "d2", "d3", "d4", "d5")  # d6, d7 = weekend (lower commuter presence)

PEAK_HOUR = 7  # 07:00-08:00 local time, weekdays
# Distance decay per minute of free-flow time. Chosen by 5-fold cross-validation of the calibrated model over
# whole junctions (21 Nov 2026; Σ GEH² 0.06: 14,848, 0.12: 14,929, 0.2: 14,621, 0.3: 15,749) - outer validation unused.
GRAVITY_LAMBDA = float(__import__("os").environ.get("GRAVITY_LAMBDA", 0.2))
LOADING_NODES_PER_ZONE = 8  # trips enter/leave the network at up to 8 local-street nodes per zone ...
# ... placed where the activity is: OSM buildings (floor area = footprint x levels) are clustered per zone (weighted
# k-means); each cluster loads at the local node nearest to its centre. Departures at 07-08 are weighted by
# residential floor area, arrivals by non-residential floor area and car-park spaces (TAG M3.1 2.3.10: connectors
# at the zone edge under-load the zone's own streets). Large car parks get their own loading node at their entrance.
DEFAULT_LEVELS = {"house": 1.5, "detached": 1.5, "semidetached_house": 1.5, "terrace": 2, "bungalow": 1,
                  "apartments": 4, "residential": 3, "dormitory": 4, "yes": 2}
RESIDENTIAL = {"house", "detached", "semidetached_house", "terrace", "bungalow", "apartments", "residential",
               "dormitory"}
NONRESIDENTIAL_RATE = {  # arrivals per m2 floor area relative to offices (morning peak: work, school)
    "office": 1.0, "commercial": 1.0, "university": 1.0, "college": 1.0, "school": 1.0, "kindergarten": 1.0,
    "hospital": 1.0, "public": 1.0, "civic": 1.0, "government": 1.0, "retail": 0.6, "supermarket": 0.6,
    "industrial": 0.4, "manufacture": 0.4, "warehouse": 0.2}
PARKING_M2_PER_SPACE = 25
BIG_CAR_PARK = 200  # spaces
EQUIV_M2_PER_SPACE = 25  # one parking space counts like 25 m2 of office floor for arrivals
# Persons -> car drivers (see module docstring for sources).
DRIVERS_INTERNAL = 0.34 / 1.34
DRIVERS_EXTERNAL = 0.47
EXPANSION_PRIOR_WEIGHT = 200  # Vodafone residents; shrinks per-KU expansion of small areas to the city ratio
# Signalised approaches: saturation flow x effective green share (HCM-style engineering defaults, not measured).
SATURATION_FLOW = 1800
GREEN_SHARE = 0.45
SIGNAL_MIN_EDGE_M = 25  # don't cap the short links inside a junction
OBSERVED_CAP_MARGIN = 1.1  # capacity >= 1.1 x the highest measured hourly volume on that approach
# City transport model 2025 (scripts/citymodel.py): daily two-way vehicles -> 07-08 with the median 07-08 share of
# the weekday total at our own detectors (Invipo 0.0706, EnCLOD 0.069; TP 189 gives 0.068-0.073).
CITYMODEL_PEAK_SHARE = 0.070
OVERPASS = ("https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter",
            "https://overpass.kumi.systems/api/interpreter")

LANE_CAPACITY = {  # effective veh/h/lane - demo defaults
    "motorway": 2000, "motorway_link": 1500, "trunk": 1600, "trunk_link": 1200,
    "primary": 1200, "primary_link": 1000, "secondary": 1000, "secondary_link": 800,
    "tertiary": 800, "tertiary_link": 700, "unclassified": 600, "residential": 500, "living_street": 300,
}
HWY_SPEEDS = {  # free-flow fallback km/h where maxspeed is missing
    "motorway": 110, "motorway_link": 60, "trunk": 80, "trunk_link": 50,
    "primary": 50, "primary_link": 40, "secondary": 45, "secondary_link": 40,
    "tertiary": 40, "tertiary_link": 35, "unclassified": 35, "residential": 30, "living_street": 20,
}
MAJOR = {"motorway", "trunk", "primary", "secondary", "motorway_link", "trunk_link", "primary_link"}
# Regional skeleton: major roads within REGION_KM of the centre are part of the network, so trips from outside enter
# the city on the road they would really use (the assignment picks it) instead of at a fixed gateway point.
REGION_KM = 25
REGION_FILTER = '["highway"~"^(motorway|trunk|primary|secondary)(_link)?$"]["access"!~"private|no"]'
# External zones: Vodafone movement endpoints (set C) clustered into this many zones (k-means, weighted by flow).
EXTERNAL_ZONES = 30
THROUGH_KM = 8
# Internal trip ends. "vodafone": departures / arrivals per cadastral area from the net change in Vodafone presence
# 06 -> 08 (blind to short trips, and in mixed areas departures and arrivals cancel). "gross": departures = night
# population x a survey rate, arrivals by day population (classic trip generation); the level factor in calibration
# absorbs the rate. Chosen by cross-validation (scripts/benchmark.sh); intrazonal trips are added in both.
TRIP_ENDS = __import__("os").environ.get("TRIP_ENDS", "gross")  # selected 21 Nov 2026, docs/calibration-benchmark.json
DEPARTURES_PER_RESIDENT = 0.28  # persons leaving 07-08 per resident (Cesko v pohybu 2019: ~2.4 trips/day, ~12 % 07-08)
CUSTOM_FILTER = (
    '["highway"~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(unclassified|residential|living_street)$"]'
    '["access"!~"private|no"]["motor_vehicle"!~"private|no"]'
)


def get_json(url, params=None):
    r = requests.get(url, params=params, timeout=120)
    r.raise_for_status()
    d = r.json()
    if "error" in d:
        raise RuntimeError(f"{url}: {d['error']}")
    return d


def first(v):
    return v[0] if isinstance(v, list) else v


def lanes_per_direction(data):
    try:
        total = max(1, int(float(str(first(data.get("lanes"))).split(";")[0])))
    except (TypeError, ValueError):
        total = None
    oneway = bool(data.get("oneway"))
    if total is None:
        return 2 if first(data.get("highway")) in ("motorway", "trunk") and oneway else 1
    return total if oneway else max(1, total // 2)


def bearing(lon0, lat0, lon1, lat1):
    dx = (lon1 - lon0) * math.cos(math.radians(lat0))
    return math.atan2(lat1 - lat0, dx)


def vodafone():
    """Per cadastral area: persons leaving home / arriving 07-08, plus external flow weights."""
    if not VODAFONE_GDB.exists():
        raise SystemExit(f"Vodafone FileGDB not found at {VODAFONE_GDB} (extract the hackathon ZIP there)")
    gdb, per = str(VODAFONE_GDB), VODAFONE_PERIOD
    ku = gpd.read_file(gdb, layer=f"OLKR_katuze_{per}_A").to_crs(4326)
    obce = gpd.read_file(gdb, layer=f"OLKR_obce_{per}_A", ignore_geometry=True)
    city = obce[obce.KOD == OLOMOUC_KOD].iloc[0]
    expansion = float(city.OBYV_SLDB) / float(city.pocet_rezidentu)  # census residents / Vodafone residents
    census = get_json(CENSUS_KU, {"where": f"KOD_OBEC_P='{OLOMOUC_KOD}'", "outFields": "KOD_KU_P,POBYOSL21",
                                  "returnGeometry": "false", "f": "json"})["features"]
    census = {int(f["attributes"]["KOD_KU_P"]): f["attributes"]["POBYOSL21"] for f in census}
    ku["census"] = ku.KOD.astype(int).map(census).fillna(0)
    w = EXPANSION_PRIOR_WEIGHT
    ku["expansion"] = (ku.census + w * expansion) / (ku.pocet_rezidentu + w)
    print("per-KU expansion (census / Vodafone residents, shrunk):",
          {r.NAZEV: round(r.expansion, 2) for r in ku.itertuples()})

    def presence(kind, hour):  # mean weekday presence per area (Vodafone persons)
        b = gpd.read_file(gdb, layer=f"OLKR_katuze_{per}_B_{kind}", ignore_geometry=True).set_index("KOD")
        return b[[f"{kind}_{d}_{hour}_h" for d in WEEKDAYS]].mean(axis=1)

    commuters = gpd.read_file(gdb, layer=f"OLKR_katuze_{per}_B_PracSkolDoj", ignore_geometry=True)
    print("vodafone commuters present at 10:00 by day d1..d7:",
          [round(commuters[f"PracSkolDoj_d{k}_10_h"].sum()) for k in range(1, 8)])
    # Flow during 07-08 ~ presence change between the hour-6 and hour-8 averages / 2 (centred on 07-08).
    leave = ((presence("Rezid", 6) - presence("Rezid", 8)) / 2).clip(lower=0) * ku.set_index("KOD").expansion
    arrive_w = presence("PracSkolDoj", 8) - presence("PracSkolDoj", 6)
    arrive_v = presence("Navst", 8) - presence("Navst", 6)
    arrive = ((arrive_w + arrive_v) / 2).clip(lower=0) * expansion
    ku["leave"] = ku.KOD.map(leave).fillna(0)
    ku["arrive"] = ku.KOD.map(arrive).fillna(0)

    # External flows Olomouc <-> other municipalities with the far endpoint: set C movements on working days that
    # arrive in the 06-12 window (leaving 06-12 or overnight), i.e. the morning trips of all purposes.
    d = gpd.read_file(gdb, layer=f"OLKR_{per}_D").to_crs(4326)
    c = gpd.read_file(gdb, layer=VODAFONE_MOVES).to_crs(4326)
    c = c[(c.zdroj_den == "pracovny_den") & (c.cil_cas_interval == "a") & c.zdroj_cas_interval.isin(["a", "c"])]
    city_shape = ku.union_all()
    near_city = city_shape.buffer(THROUGH_KM / 111)
    ext_in, ext_out, through = [], [], []
    for _, r in c.iterrows():
        if r.geometry is None or r.geometry.is_empty:
            continue
        line = r.geometry.geoms[0] if r.geometry.geom_type == "MultiLineString" else r.geometry
        if r.cil_agg_id == OLOMOUC_KOD and r.zdroj_agg_id != OLOMOUC_KOD:
            ext_in.append((line.coords[0], r.pocet, r.zdroj_nazev))
        elif r.zdroj_agg_id == OLOMOUC_KOD and r.cil_agg_id != OLOMOUC_KOD:
            ext_out.append((line.coords[-1], r.pocet, r.cil_nazev))
        elif r.zdroj_agg_id != OLOMOUC_KOD and r.cil_agg_id != OLOMOUC_KOD and line.intersects(near_city):
            # movement between two other places that passes near the city (straight line within ~8 km): the regional
            # network decides whether it uses the city streets or the D35 / D46 bypass; without it the census sections
            # on the bypass would see traffic the model lacks. Far pairs (e.g. Brno - Ostrava on the D1) stay out.
            through.append((line.coords[0], line.coords[-1], r.pocet, r.zdroj_nazev, r.cil_nazev))
    # Share of commuting residents whose destination is outside Olomouc.
    commute_out = d[(d.zdroj_agg_id == OLOMOUC_KOD) & (d.typ_cesty == "prace_skola")].pocet.sum()
    out_share = float(commute_out) / float(city.prace_skola_vyjizdejici)
    print(f"vodafone: expansion x{expansion:.2f}, leave {ku.leave.sum():.0f}, arrive {ku.arrive.sum():.0f} persons/h,"
          f" residents leaving the city {out_share:.0%}")
    return ku, ext_in, ext_out, through, out_share, expansion, {r.NAZEV: round(r.expansion, 3) for r in ku.itertuples()}


def land_use(area):
    """OSM buildings and car parks inside the city as activity points: departure weight (residential floor m2) and
    arrival weight (non-residential floor m2 x rate + spaces x 25), tagged with their zone index later."""
    gdf = ox.features_from_polygon(area, tags={"building": True, "amenity": "parking"})
    gdf = gdf[gdf.geometry.geom_type.isin(["Polygon", "MultiPolygon", "Point"])]
    metric = gdf.to_crs(5514)
    out = []
    for (idx, row), geom_m in zip(gdf.iterrows(), metric.geometry):
        area_m2 = geom_m.area
        b = row.get("building")
        b = b if isinstance(b, str) else None
        spaces = 0
        if row.get("amenity") == "parking" and row.get("access") not in ("private", "no"):
            try:
                spaces = int(float(str(row.get("capacity")).split(";")[0]))
            except (TypeError, ValueError):
                spaces = int(area_m2 / PARKING_M2_PER_SPACE)
            if row.get("parking") in ("multi-storey", "underground") and not str(row.get("capacity") or "").strip():
                spaces *= 2
        try:
            levels = float(str(row.get("building:levels")).split(";")[0])
        except (TypeError, ValueError):
            levels = DEFAULT_LEVELS.get(b, 2) if b else 0
        floor = area_m2 * max(1.0, levels) if b else 0.0
        prod = floor if b in RESIDENTIAL else (0.5 * floor if b == "yes" else 0.0)
        attr = floor * NONRESIDENTIAL_RATE.get(b, 0.0) + (0.25 * floor if b == "yes" else 0.0) + spaces * EQUIV_M2_PER_SPACE
        if prod <= 0 and attr <= 0:
            continue
        c = row.geometry.representative_point() if row.geometry.geom_type != "Point" else row.geometry
        out.append({"lon": c.x, "lat": c.y, "prod": prod, "attr": attr, "spaces": spaces})
    print(f"land use: {len(out)} buildings / car parks, residential {sum(a['prod'] for a in out) / 1e6:.1f} km2 floor")
    return out


def turn_restrictions(G, area, edge_index):
    """OSM turn restrictions (type=restriction, via a node) as banned (from edge, to edge) pairs."""
    cache = Path(__file__).resolve().parent / ".cache" / "restrictions.json"
    if not cache.exists():
        w, s, e, n = area.bounds
        q = f'[out:json][timeout:120];relation["type"="restriction"]({s},{w},{n},{e});out body;'
        for url in OVERPASS:  # public instances are often overloaded; try the next one
            try:
                r = requests.post(url, data={"data": q}, timeout=180, headers={"User-Agent": "olomouc-closure-sim/1.0"})
                r.raise_for_status()
                json.loads(r.text)
                break
            except (requests.RequestException, ValueError) as err:
                print(f"overpass {url}: {err}")
        else:
            raise SystemExit("turn restrictions: no Overpass instance answered")
        cache.write_text(r.text)
    rels = json.loads(cache.read_text())["elements"]
    ways = defaultdict(set)  # (u, v) edge -> OSM way ids
    for (u, v) in edge_index:
        for k, d in G.get_edge_data(u, v).items():
            ids = d.get("osmid")
            ways[(u, v)].update(ids if isinstance(ids, list) else [ids])
    into, out_of = defaultdict(list), defaultdict(list)
    for (u, v) in edge_index:
        into[v].append((u, v))
        out_of[u].append((u, v))
    banned, used = set(), 0
    for rel in rels:
        tag = rel.get("tags", {}).get("restriction", "")
        m = {role: [x for x in rel["members"] if x["role"] == role] for role in ("from", "via", "to")}
        if not tag or len(m["via"]) != 1 or m["via"][0]["type"] != "node" or not m["from"] or not m["to"]:
            continue
        via = m["via"][0]["ref"]
        froms = [k for k in into.get(via, []) if ways[k] & {x["ref"] for x in m["from"]}]
        tos = [k for k in out_of.get(via, []) if ways[k] & {x["ref"] for x in m["to"]}]
        if not froms or not tos:
            continue
        used += 1
        for a in froms:
            if tag.startswith("no_"):
                banned.update((edge_index[a], edge_index[b]) for b in tos)
            elif tag.startswith("only_"):
                banned.update((edge_index[a], edge_index[b]) for b in out_of[via] if b not in tos)
    print(f"turn restrictions: {used} of {len(rels)} OSM relations matched, {len(banned)} banned movements")
    return sorted(banned)


def furness(seed, rows, cols, iterations=100):
    """Doubly constrained matrix: scale seed so row sums = rows and column sums = cols."""
    t = seed.copy()
    for _ in range(iterations):
        rs = t.sum(axis=1)
        t *= np.divide(rows, rs, out=np.zeros_like(rows), where=rs > 0)[:, None]
        cs = t.sum(axis=0)
        t *= np.divide(cols, cs, out=np.zeros_like(cols), where=cs > 0)[None, :]
    return t


def main():
    zones = get_json(ZONES_URL)["features"]
    area = unary_union([shape(z["geometry"]) for z in zones])
    area_buffered = area.buffer(0.02)  # ~1.5-2 km so bypasses just outside the city stay in
    center = area.centroid

    G = ox.graph_from_polygon(area_buffered, custom_filter=CUSTOM_FILTER, simplify=False, retain_all=False)
    region = affinity.scale(center.buffer(REGION_KM / 111), xfact=1 / math.cos(math.radians(center.y)), yfact=1)
    R = ox.graph_from_polygon(region, custom_filter=REGION_FILTER, simplify=False, retain_all=False)
    G = nx.compose(R, G)  # same OSM node ids: the city streets join the regional roads where they meet
    # Keep traffic signals as graph nodes: OSM signal nodes and nodes nearest to Invipo controllers.
    for n, d in G.nodes(data=True):
        if d.get("highway") == "traffic_signals":
            d["signal"] = True
    for lon, lat in signal_positions():
        G.nodes[ox.distance.nearest_nodes(G, lon, lat)]["signal"] = True
    G = ox.simplify_graph(G, node_attrs_include=["signal"])
    G = ox.truncate.largest_component(G, strongly=True)
    G = ox.add_edge_speeds(G, hwy_speeds=HWY_SPEEDS)
    G = ox.add_edge_travel_times(G)
    print(f"zones: {len(zones)}, graph: {G.number_of_nodes()} nodes, {G.number_of_edges()} edges")

    best = {}  # collapse parallel edges to the fastest one; drop self-loops
    for u, v, k, d in G.edges(keys=True, data=True):
        if u != v and ((u, v) not in best or d["travel_time"] < best[(u, v)]["travel_time"]):
            best[(u, v)] = d

    node_ids = list(G.nodes)
    node_index = {n: i for i, n in enumerate(node_ids)}
    edges, edge_index = [], {}
    for (u, v), d in best.items():
        hwy = first(d.get("highway"))
        coords = (list(d["geometry"].coords) if "geometry" in d
                  else [(G.nodes[n]["x"], G.nodes[n]["y"]) for n in (u, v)])
        lanes = lanes_per_direction(d)
        cap = LANE_CAPACITY.get(hwy, 500) * lanes
        signal = bool(G.nodes[v].get("signal") and d["length"] >= SIGNAL_MIN_EDGE_M)
        if signal:
            cap = min(cap, lanes * SATURATION_FLOW * GREEN_SHARE)
        edge_index[(u, v)] = len(edges)
        edges.append({
            "u": node_index[u], "v": node_index[v], "t0": round(d["travel_time"], 2), "cap": round(cap),
            "len": round(d["length"], 1), "hwy": hwy, "name": first(d.get("name")) or "", "lanes": lanes,
            "oneway": bool(d.get("oneway")), "signal": signal,
            "roundabout": first(d.get("junction")) in ("roundabout", "circular"),
            "ref": ";".join(sorted({str(r) for r in (d.get("ref") if isinstance(d.get("ref"), list) else [d.get("ref")]) if r})),
            "coords": [[round(x, 6), round(y, 6)] for x, y in coords],
        })
    print(f"signal-controlled approaches: {sum(e['signal'] for e in edges)} edges")

    net = Net([[G.nodes[n]["x"], G.nodes[n]["y"]] for n in node_ids], edges, center.y)
    stations = enclod_stations(net) + invipo_stations(net) + rsd_stations(net, area, region) + telraam_stations(net)
    for c in citymodel_links(edges):
        hourly = [None] * 24
        hourly[PEAK_HOUR] = round(c["total"] * CITYMODEL_PEAK_SHARE)
        stations.append({
            "name": f"Dopravní model města 2025 · {edges[c['edges'][0]]['name'] or edges[c['edges'][0]]['hwy']}",
            "source": "citymodel", "role": "model", "lon": c["lon"], "lat": c["lat"], "edges": c["edges"],
            "mode": "sum", "hourly": hourly,
            "note": f"city model 2025 ({c['map']}): OA {c['OA']} + LNV {c['LNV']} + TNV {c['TNV']} vehicles/day "
                    f"× {CITYMODEL_PEAK_SHARE} (07–08 share at our detectors)"})

    # Zones: a representative node (for gravity distances) and spread-out loading nodes on local streets.
    # Loading nodes never sit between a count site and its junction (TAG M3.1 2.4.15: trips loaded there would skip
    # the counted link): not at the downstream end of any counted edge, and not within 50 m of a signal junction.
    counted_ends = {node_ids[edges[e]["v"]] for st in stations for e in st["edges"]}
    signal_xy = np.array([[G.nodes[node_ids[e["v"]]]["x"], G.nodes[node_ids[e["v"]]]["y"]] for e in edges if e["signal"]])
    def near_signal(n):
        dx = (signal_xy[:, 0] - G.nodes[n]["x"]) * math.cos(math.radians(center.y)) * 111_320
        dy = (signal_xy[:, 1] - G.nodes[n]["y"]) * 111_320
        return bool(len(signal_xy)) and float(np.min(dx * dx + dy * dy)) < 50 ** 2
    local_nodes = [n for n in G.nodes
                   if not any(first(d.get("highway")) in MAJOR for _, _, d in G.edges(n, data=True))
                   and n not in counted_ends and not near_signal(n)]
    zone_nodes, zone_out, zone_in, zone_meta = [], [], [], []
    activity = land_use(area)
    from shapely.strtree import STRtree
    zone_polys = [shape(z["geometry"]) for z in zones]
    ztree = STRtree(zone_polys)
    for a in activity:
        pt = Point(a["lon"], a["lat"])
        hit = [i for i in ztree.query(pt) if zone_polys[i].contains(pt)]
        a["zone"] = int(hit[0]) if hit else -1
    kx = math.cos(math.radians(center.y)) * 111_320
    for zi, z in enumerate(zones):
        poly = shape(z["geometry"])
        p = poly.representative_point()
        n = ox.distance.nearest_nodes(G, p.x, p.y)
        inside = [m for m in local_nodes if poly.contains(Point(G.nodes[m]["x"], G.nodes[m]["y"]))] or [n]
        xy = np.array([[G.nodes[m]["x"] * kx, G.nodes[m]["y"] * 111_320] for m in inside])
        nearest = lambda x, y: inside[int(np.argmin(((xy - [x * kx, y * 111_320]) ** 2).sum(axis=1)))]
        acts = [a for a in activity if a["zone"] == zi]
        big = [a for a in acts if a["spaces"] >= BIG_CAR_PARK]
        rest = [a for a in acts if a["spaces"] < BIG_CAR_PARK]
        w_out, w_in = defaultdict(float), defaultdict(float)
        for a in big:  # own loading node at the entrance (nearest local node to the car park)
            w_in[nearest(a["lon"], a["lat"])] += a["attr"]
        k = max(1, min(LOADING_NODES_PER_ZONE - len({nearest(a["lon"], a["lat"]) for a in big}), len(inside), len(rest)))
        if rest:
            X = np.array([[a["lon"] * kx, a["lat"] * 111_320] for a in rest])
            wts = np.array([a["prod"] + a["attr"] for a in rest]) + 1e-6
            km = KMeans(n_clusters=k, n_init=4, random_state=0).fit(X, sample_weight=wts)
            for c, (cx, cy) in enumerate(km.cluster_centers_):
                node = nearest(cx / kx, cy / 111_320)
                for a, lab in zip(rest, km.labels_):
                    if lab == c:
                        w_out[node] += a["prod"]
                        w_in[node] += a["attr"]
        loading = sorted(set(w_out) | set(w_in), key=lambda m: -(w_out[m] + w_in[m]))
        if not loading:  # no mapped buildings: one node at the zone centre
            loading = [nearest(p.x, p.y)]
            w_out[loading[0]] = w_in[loading[0]] = 1.0
        # every node keeps a small share (10 % of the zone mean) so no loading point is switched off entirely
        def shares(w):
            tot = sum(w[m] for m in loading) or 1.0
            raw = [w[m] / tot + 0.1 / len(loading) for m in loading]
            return [round(r / sum(raw), 4) for r in raw]
        zone_nodes.append(n)
        zone_out.append(max(0.0, z["properties"].get("PopGrid_Nocni") or 0))
        zone_in.append(max(0.0, z["properties"].get("PopGrid_Denni") or 0))
        zone_meta.append({"name": z["properties"]["name"], "nodes": [node_index[m] for m in loading],
                          "wOut": shares(w_out), "wIn": shares(w_in), "lon": round(p.x, 6), "lat": round(p.y, 6)})
    print(f"loading nodes: {sum(len(z['nodes']) for z in zone_meta)} in {len(zone_meta)} zones, "
          f"{sum(1 for a in activity if a['spaces'] >= BIG_CAR_PARK)} large car parks with their own node")

    H = nx.DiGraph()
    for (u, v), d in best.items():
        H.add_edge(u, v, w=d["travel_time"])

    # Vodafone trip ends per cadastral area, split to microzones by night (leave) / day (arrive) population.
    ku, ext_in, ext_out, through, out_share, expansion, ku_expansion = vodafone()
    # External zones: k-means of the far endpoints (weighted by flow). Points beyond the regional network are moved
    # in along their bearing to its edge, so e.g. Brno and Prague load where their roads enter the region.
    def clamp(lon, lat):
        dx, dy = (lon - center.x) * math.cos(math.radians(center.y)) * 111, (lat - center.y) * 111
        r = math.hypot(dx, dy)
        k = min(1.0, 0.92 * REGION_KM / r) if r else 1.0
        return center.x + dx * k / 111 / math.cos(math.radians(center.y)), center.y + dy * k / 111
    ends = [(clamp(*p[:2]), w, n) for p, w, n in ext_in + ext_out]
    ends += [(clamp(*p[:2]), w, n) for p, _, w, n, _ in through] + [(clamp(*q[:2]), w, n) for _, q, w, _, n in through]
    X = np.array([[(lon - center.x) * math.cos(math.radians(center.y)), lat - center.y] for (lon, lat), _, _ in ends])
    km = KMeans(n_clusters=EXTERNAL_ZONES, n_init=10, random_state=0).fit(X, sample_weight=[w for _, w, _ in ends])
    label = lambda lon, lat: int(km.predict([[(lon - center.x) * math.cos(math.radians(center.y)), lat - center.y]])[0])
    city_nodes = {n for n in G.nodes if area.contains(Point(G.nodes[n]["x"], G.nodes[n]["y"]))}
    # villages reach the network on ordinary roads: never load an external zone onto a motorway or its ramps
    ramp = {"motorway", "motorway_link", "trunk_link", "primary_link"}
    major_nodes = [n for n in G.nodes if n not in city_nodes
                   and any(first(d.get("highway")) in MAJOR for _, _, d in G.edges(n, data=True))
                   and not any(first(d.get("highway")) in ramp for _, _, d in G.edges(n, data=True))
                   and not any(first(d.get("highway")) in ramp for _, _, d in G.in_edges(n, data=True))]
    major_xy = np.array([[(G.nodes[n]["x"] - center.x) * math.cos(math.radians(center.y)), G.nodes[n]["y"] - center.y]
                         for n in major_nodes])
    gateways, ext_names = [], []
    for k, cxy in enumerate(km.cluster_centers_):
        gateways.append(major_nodes[int(np.argmin(((major_xy - cxy) ** 2).sum(axis=1)))])
        heaviest = Counter()
        for ((lon, lat), w, n), lab in zip(ends, km.labels_):
            if lab == k:
                heaviest[n] += w
        ext_names.append(heaviest.most_common(1)[0][0])
    print(f"external zones: {len(gateways)} ({len(set(gateways))} distinct loading nodes)")
    nz, ng = len(zones), len(gateways)
    zone_ku = []
    for z in zones:
        p = shape(z["geometry"]).representative_point()
        hit = ku[ku.contains(p)]
        zone_ku.append(hit.index[0] if len(hit) else ku.distance(p).idxmin())
    night_ku, day_ku = defaultdict(float), defaultdict(float)
    for i, k in enumerate(zone_ku):
        night_ku[k] += zone_out[i]
        day_ku[k] += zone_in[i]
    rows = np.zeros(nz + ng)
    cols = np.zeros(nz + ng)
    for i, k in enumerate(zone_ku):
        rows[i] = ku.at[k, "leave"] * (zone_out[i] / night_ku[k] if night_ku[k] else 0)
        cols[i] = ku.at[k, "arrive"] * (zone_in[i] / day_ku[k] if day_ku[k] else 0)
    # Residents leaving the city exit via gateways; arrivals not explained by internal departures enter.
    outflow = out_share * rows[:nz].sum()
    inflow = cols[:nz].sum() - (rows[:nz].sum() - outflow)
    if TRIP_ENDS == "gross":  # entering commuters stay for hours, so Vodafone sees them: keep the inflow
        rows[:nz] = np.array(zone_out) * DEPARTURES_PER_RESIDENT
        outflow = out_share * rows[:nz].sum()
        cols[:nz] = np.array(zone_in) / max(sum(zone_in), 1) * (rows[:nz].sum() - outflow + inflow)
    for weights, total, target in ((ext_in, inflow, rows), (ext_out, outflow, cols)):
        per_gw = np.zeros(ng)
        for p, w, _ in weights:
            per_gw[label(*clamp(*p[:2]))] += w
        target[nz:] = total * per_gw / per_gw.sum()
    print(f"persons/h 07-08: internal departures {rows[:nz].sum():.0f}, entering {inflow:.0f}, leaving {outflow:.0f}")

    # Gravity seed exp(-lambda * free-flow minutes); no intrazonal or gateway->gateway trips.
    centroid_nodes = zone_nodes + gateways
    seed = np.zeros((nz + ng, nz + ng))
    for i, ni in enumerate(centroid_nodes):
        dist = nx.single_source_dijkstra_path_length(H, ni, weight="w")
        for j, nj in enumerate(centroid_nodes):
            if i != j and ni != nj and nj in dist and not (i >= nz and j >= nz):
                seed[i, j] = math.exp(-GRAVITY_LAMBDA * dist[nj] / 60)
    # Intrazonal trips (between a zone's own loading points): cost = half the time to the nearest other zone.
    for i in range(nz):
        others = [seed[i, j] for j in range(nz) if j != i and seed[i, j] > 0]
        if others and len(zone_meta[i]["nodes"]) > 1:
            seed[i, i] = math.sqrt(max(others))  # exp(-λ·t/2) = sqrt(exp(-λ·t)) for the nearest zone
    persons = furness(seed, rows, cols)
    # Through traffic between gateways: Vodafone flows between other places whose line crosses the city,
    # in the same units as inbound flows, so through/inbound weight x inbound persons/h gives persons/h.
    w_in = sum(w for _, w, _ in ext_in)
    for (o, dst, w, _, _) in through:
        go, gd = label(*clamp(*o[:2])), label(*clamp(*dst[:2]))
        if go != gd:
            persons[nz + go, nz + gd] += inflow * w / w_in
    print(f"through traffic: {persons[nz:, nz:].sum():.0f} persons/h ({len(through)} Vodafone flows cross the city)")
    drivers = np.full(persons.shape, DRIVERS_EXTERNAL)
    drivers[:nz, :nz] = DRIVERS_INTERNAL
    od = persons * drivers
    prior = [[int(i), int(j), round(float(od[i, j]), 3)] for i, j in zip(*np.nonzero(od > 1e-3))]
    print(f"prior OD: {len(prior)} cells, {od.sum():.0f} veh/h "
          f"(internal {od[:nz, :nz].sum():.0f}, crossing the boundary {od.sum() - od[:nz, :nz].sum():.0f})")

    banned = turn_restrictions(G, area_buffered, edge_index)

    # Measured signal approaches: the detectors show how many lanes reach the stop line (OSM often has no lanes tag
    # or counts only the running lanes, not turn bays), and the hourly counts show what the approach actually
    # carried - its capacity cannot be lower. Use both as lower bounds on the approach capacity.
    raised = 0
    for s in stations:
        if s["source"] != "invipo" or s["role"] != "calibration":
            continue
        e = edges[s["edges"][0]]
        peak = max(v for v in s["hourly"] if v is not None)
        bound = max(s["lanes"] * SATURATION_FLOW * GREEN_SHARE if e["signal"] else 0, OBSERVED_CAP_MARGIN * peak)
        if bound > e["cap"]:
            e["cap"], e["capSource"] = round(bound), "detectors"
            raised += 1
    print(f"approach capacities raised to detector lanes / observed throughput: {raised}")

    centroids = zone_meta + [{"name": f"Vnější zóna: {ext_names[k]}", "nodes": [node_index[g]],
                              "lon": round(G.nodes[g]["x"], 6), "lat": round(G.nodes[g]["y"], 6), "gateway": True}
                             for k, g in enumerate(gateways)]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "meta": {"peakHour": PEAK_HOUR, "gravityLambdaPerMin": GRAVITY_LAMBDA,
                 "driversPerPerson": {"internal": round(DRIVERS_INTERNAL, 3), "external": DRIVERS_EXTERNAL},
                 "signals": {"saturationFlow": SATURATION_FLOW, "greenShare": GREEN_SHARE},
                 "vodafone": {"period": VODAFONE_PERIOD, "cityExpansion": round(expansion, 3),
                              "kuExpansion": ku_expansion, "residentsLeavingCity": round(out_share, 3)},
                 "sources": ["OpenStreetMap contributors (ODbL)", ZONES_URL, CENSUS_KU,
                             "https://gisint.kr-olomoucky.cz (EnCLOD traffic profiles)",
                             "https://data-ol.invipo.partners (traffic-signal detectors, ODbL)",
                             "https://geoportal.rsd.cz (ŘSD traffic census 2025)", "https://telraam.net",
                             "https://kam.olomouc.eu/s/model-dopravy/ (city transport model 2025, City Traffic s.r.o.)",
                             "Vodafone mobility data, Olomoucky kraj (hackathon)"]},
        "nodes": [[round(G.nodes[n]["x"], 6), round(G.nodes[n]["y"], 6)] for n in node_ids],
        "edges": edges, "centroids": centroids,
        "prior": prior, "stations": stations, "bannedTurns": banned,
    }, separators=(",", ":")))
    print(f"wrote {OUT} ({OUT.stat().st_size / 1e6:.1f} MB), stations: {len(stations)}")


if __name__ == "__main__":
    main()
