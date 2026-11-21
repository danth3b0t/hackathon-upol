"""Measured traffic counts snapped to the model network.

Every station gets 24 hourly values (mean weekday veh/h, both directions unless stated, None = no data):
- EnCLOD profiles (Olomoucky kraj ArcGIS): 15-min counts with speed bands, autumn 2025 weekdays.
- Invipo traffic-signal detectors (data-ol.invipo.partners, ODbL): weekday 10-min profiles per detector,
  matched to the approach road by the detector's compass bearing in the north-up junction layout.
- RSD national traffic census 2025: daily two-way volume per section; only 07-08 via TP 189 hourly shares.
- Telraam: 3 camera sites, hourly counts (daylight hours only).
"""
import json
import math
import re
import unicodedata
from collections import defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import requests
from shapely.geometry import LineString, Point

TZ = ZoneInfo("Europe/Prague")
CACHE = Path(__file__).resolve().parent / ".cache"

ENCLOD_PROFILES = ("https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/dopravn%C3%AD_profily_v_Olomouci/"
                   "FeatureServer/0/query")
ENCLOD_COUNTS = ("https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/"
                 "po%C4%8Dty_pr%C5%AFjezd%C5%AF_automobil%C5%AF_dopravn%C3%ADmi_profily_v_Olomouci/FeatureServer/0/query")
ENCLOD_PERIOD = ("2025-10-01", "2025-12-01")  # autumn weekdays, same season as Vodafone / Invipo
INVIPO = "https://data-ol.invipo.partners/api/datasets/v2/traffic-control"
INVIPO_PERIOD = ("2026-09-30T22:00:00.000Z", "2026-11-20T22:59:59.999Z")  # 1 Oct - 20 Nov 2026
RSD = "https://geoportal.rsd.cz/arcgis/rest/services/WMS_objekty/MapServer/16/query"
# TP 189 (2018) appendix 1.1: autumn weekday 07-08 share of daily traffic, by road class code PKOD_TR_K.
RSD_PEAK_SHARE = {"1": 0.0673, "2": 0.0684}
RSD_PEAK_SHARE_DEFAULT = 0.0733
# The census gives RPDI (annual average of all days). The hourly shares above are shares of the day's own traffic,
# so first convert RPDI to an autumn working day: TP 189 annex 2 (autumn Tue-Thu = 111-114 % of the weekly
# average) x annex 3.1 (October-November = 95-103 % of RPDI for cars) ~= 1.12.
RSD_WEEKDAY_FACTOR = 1.12
# EnCLOD: weekdays before the Velkomoravská 1+1 lane regime (3 Nov - 19 Dec 2025, ŘSD), without public holidays
# (28 Oct 2025) and without station-days below 60 % of the station's median weekday total (outages / partial days).
ENCLOD_BASELINE_END = date(2025, 11, 3)
CZ_HOLIDAYS = {date(2025, 10, 28), date(2025, 11, 17)}
ENCLOD_MIN_DAY_SHARE = 0.6
TELRAAM_SEGMENTS = {9000009871: "Telraam – faculty front", 9000009799: "Telraam – faculty side",
                    9000012407: "Telraam – Pevnost poznání"}
TELRAAM_PERIOD = (date(2026, 10, 1), date(2026, 11, 20))
SPEED_MIDPOINTS = (20, 45, 70)  # km/h for EnCLOD bands <30, 30-60, >60
# EnCLOD magnetometers that do not measure the street they snap to (checked against OSM, Overpass 21 Nov 2026:
# the sensor lies on a service road / driveway / car park, the named street is >= 25 m away).
ENCLOD_NOT_ROAD = {
    "Tržnice/Polská": "service road of the market car park (0 m), not Polská",
    "U Letadla": "service road / car park (1-4 m), not Studentská",
    "Billa (Hynaisova)": "Billa car-park driveway (10 m); Hynaisova is 25 m away",
    "Šmeralova OUT/17.listopadu": "service road at a car park (0-3 m)",
    "Parkoviště Flora": "car-park gate",
}
# Invipo junctions whose detector layout does not match the street network (checked 21 Nov 2026 by testing the
# layout at 0/90/180/270 degrees against OSM road classes): main-road volumes land on side streets, and 90 vs 270
# degrees cannot be told apart, so the arms cannot be assigned reliably. Their approaches are not used.
INVIPO_LAYOUT_UNRELIABLE = {
    "136": "layout rotated ~90 deg: ~1,000 veh/h on tř. Svornosti, ~200 on Foerstrova (I/35)",
    "128": "layout rotated ~90 deg: ~900 veh/h on Roháče z Dubé / Sladovní, ~130 on Pavlovická",
    "126": "one controller drives two junctions; detector groups of several arms overlap",
}
# Held-out validation (never fitted): whole junctions / census sections spread over the city, plus Telraam.
# Everything else that passed the checks above is used for calibration.
INVIPO_HOLDOUT = {"105", "125", "130", "135", "211", "C107_ELTODO_Kosmonautu_Halkova"}
RSD_HOLDOUT = {"7-1930", "7-4876", "7-4865", "7-1921"}
# Census sections on the regional roads around the city (motorways, I and II class, PKOD_TR_K 1-3) within
# RSD_CORDON_KM of the city: they measure what enters and leaves it. Sections further out (Prostějov, Přerov, ...)
# carry mostly local traffic of other towns, which the model does not contain. One in five (by section number) is
# held out like the city holdout.
RSD_REGIONAL_CLASSES = {"1", "2", "3"}
RSD_CORDON_KM = 3
RSD_REGIONAL_HWY = {"motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link", "secondary",
                    "secondary_link"}
# A single lane cannot carry more than ~1,900 veh/h; detectors above that are faulty or double-counting.
MAX_LANE_FLOW = 1900


def cached(name, fetch):
    path = CACHE / name
    if path.exists():
        return json.loads(path.read_text())
    value = fetch()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value))
    return value


def get_json(url, params=None):
    r = requests.get(url, params=params, timeout=180)
    r.raise_for_status()
    d = r.json()
    if isinstance(d, dict) and "error" in d:
        raise RuntimeError(f"{url}: {d['error']}")
    return d


def post_json(url, body):
    r = requests.post(url, json=body, timeout=180)
    r.raise_for_status()
    return r.json()


def norm(s):
    return unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()


def angle_diff(a, b):
    return abs(math.remainder(a - b, math.tau))


def compass(b):
    """Math bearing (rad, east=0, counter-clockwise) -> 8-point compass label."""
    deg = (90 - math.degrees(b)) % 360
    return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][int((deg + 22.5) // 45) % 8]


class Net:
    """Model edges in a local metric frame for snapping."""

    def __init__(self, nodes, edges, lat0):
        self.kx = math.cos(math.radians(lat0)) * 111_320
        self.ky = 111_320
        self.nodes = [(x * self.kx, y * self.ky) for x, y in nodes]
        self.edges = edges
        self.lines = [LineString([self.m(x, y) for x, y in e["coords"]]) for e in edges]

    def m(self, lon, lat):
        return lon * self.kx, lat * self.ky

    def heading(self, i):
        (x0, y0), (x1, y1) = self.lines[i].coords[0], self.lines[i].coords[-1]
        return x1 - x0, y1 - y0

    def near(self, pt, max_dist):
        return sorted((self.lines[i].distance(pt), i) for i in range(len(self.lines))
                      if self.lines[i].distance(pt) <= max_dist)

    def both_directions(self, line_m, max_dist=40):
        """Edges along a measured road section, one per direction (or one if the road is one-way). Candidates near the
        midpoint are ranked by how well they follow the section over +-40 m (a street that crosses or runs under the
        census road near the midpoint drifts away), with the direction taken locally at the midpoint (long edges curve)."""
        mid = line_m.interpolate(0.5, normalized=True)
        a = line_m.interpolate(max(0, line_m.length / 2 - 10))
        b = line_m.interpolate(min(line_m.length, line_m.length / 2 + 10))
        dx, dy = b.x - a.x, b.y - a.y
        n = math.hypot(dx, dy) or 1
        samples = [line_m.interpolate(min(line_m.length, max(0, line_m.length / 2 + o))) for o in (-40, -20, 0, 20, 40)]
        fwd, bwd = [], []
        for _, i in self.near(mid, max_dist):
            line = self.lines[i]
            s = line.project(mid)
            p, q = line.interpolate(max(0, s - 5)), line.interpolate(min(line.length, s + 5))
            hx, hy = q.x - p.x, q.y - p.y
            c = (hx * dx + hy * dy) / (n * (math.hypot(hx, hy) or 1))
            follow = sum(line.distance(pt) for pt in samples) / len(samples)
            if c > 0.5:
                fwd.append((follow, i))
            elif c < -0.5:
                bwd.append((follow, i))
        # an edge that stays > 12 m from the section on average is another road: no match for that direction
        return [min(lst)[1] for lst in (fwd, bwd) if lst and min(lst)[0] <= 12]


def empty_hours():
    return [None] * 24


# --------------------------------------------------------------------------- EnCLOD
def enclod_stations(net):
    def fetch():
        rows, offset = [], 0
        while True:
            d = get_json(ENCLOD_COUNTS, {
                "where": f"TIMESTAMP >= '{ENCLOD_PERIOD[0]}' AND TIMESTAMP < '{ENCLOD_PERIOD[1]}'",
                "outFields": "PROFIL_ID,TIMESTAMP,INTENZITA,VJEZD,VYJEZD,RYCHLOST_DO_30,RYCHLOST_30_60,RYCHLOST_NAD_60",
                "orderByFields": "OBJECTID", "resultOffset": offset, "resultRecordCount": 2000, "f": "json"})
            rows += [f["attributes"] for f in d["features"]]
            if len(d["features"]) < 2000:
                return rows
            offset += 2000

    rows = cached("enclod_autumn2025.json", fetch)
    rows_by_pid = defaultdict(list)
    for a in rows:
        rows_by_pid[a["PROFIL_ID"]].append(a)
    day_total = defaultdict(lambda: defaultdict(int))
    for a in rows:
        t = datetime.fromisoformat(a["TIMESTAMP"]).astimezone(TZ)
        day_total[a["PROFIL_ID"]][t.date()] += a["INTENZITA"] or 0
    good_days = {}
    for pid, totals in day_total.items():
        wd = [d for d in totals if d.weekday() < 5 and d not in CZ_HOLIDAYS and d < ENCLOD_BASELINE_END]
        if not wd:
            continue
        med = sorted(totals[d] for d in wd)[len(wd) // 2]
        good_days[pid] = {d for d in wd if totals[d] >= ENCLOD_MIN_DAY_SHARE * med}
    hours = defaultdict(lambda: [0, 0, 0, 0, 0, 0, 0])  # (pid, date, hour) -> vol, bands x3, quarters, in, out
    for a in rows:
        t = datetime.fromisoformat(a["TIMESTAMP"]).astimezone(TZ)
        if t.date() not in good_days.get(a["PROFIL_ID"], ()):
            continue
        h = hours[(a["PROFIL_ID"], t.date(), t.hour)]
        h[0] += a["INTENZITA"] or 0
        h[1] += a["RYCHLOST_DO_30"] or 0
        h[2] += a["RYCHLOST_30_60"] or 0
        h[3] += a["RYCHLOST_NAD_60"] or 0
        h[4] += 1
        h[5] += abs(a["VJEZD"] or 0)
        h[6] += abs(a["VYJEZD"] or 0)
    # Zero-traffic quarters are not stored, so every good day counts for every hour (missing quarter = 0).
    active_days = good_days
    per = defaultdict(lambda: defaultdict(list))
    for (pid, day, hour), h in hours.items():
        per[pid][hour].append(h)
    profiles = get_json(ENCLOD_PROFILES, {"where": "1=1", "outFields": "*", "outSR": 4326, "f": "geojson"})["features"]
    stations = []
    for f in profiles:
        pid, name = f["properties"]["ID"], f["properties"]["NAZEV"]
        if pid not in per:
            continue
        ndays = len(active_days[pid])
        hourly = empty_hours()
        for hour, hs in per[pid].items():
            hourly[hour] = round(sum(x[0] for x in hs) / ndays)
        v_in = sum(x[5] for hs in per[pid].values() for x in hs)
        v_out = sum(x[6] for hs in per[pid].values() for x in hs)
        one_dir = min(v_in, v_out) < 0.05 * max(v_in, v_out, 1)
        bands = [sum(x[i] for x in per[pid].get(7, [])) for i in (1, 2, 3)]
        lon, lat = f["geometry"]["coordinates"][:2]
        pt = Point(*net.m(lon, lat))
        tokens = [t for t in re.split(r"[^a-z0-9.]+", norm(name)) if len(t) >= 5]
        cand = net.near(pt, 150)
        named = [(d, i) for d, i in cand if any(t in norm(net.edges[i]["name"]) for t in tokens)]
        d0, key = (named or cand or [(None, None)])[0]
        if key is None:
            continue
        e = net.edges[key]
        rev = [i for i, x in enumerate(net.edges) if x["u"] == e["v"] and x["v"] == e["u"]]
        edges = [key] + rev
        if not one_dir and not rev:  # dual carriageway: opposite edge of the same road
            hx, hy = net.heading(key)
            opp = [(d, i) for d, i in net.near(pt, 60) if net.edges[i]["name"] == e["name"] and i != key
                   and hx * net.heading(i)[0] + hy * net.heading(i)[1] < 0]
            edges += [opp[0][1]] if opp else []
        not_road = ENCLOD_NOT_ROAD.get(name)
        # Observed response to the Velkomoravská 1+1 regime (from 3 Nov 2025): clean weekdays in the regime vs the
        # baseline, daily and 07-08. Reported for the closure backtest only, never fitted.
        base_days = sorted(active_days[pid])
        reg_days = [d for d, v in day_total[pid].items() if d >= ENCLOD_BASELINE_END and d.weekday() < 5
                    and d not in CZ_HOLIDAYS and base_days
                    and v >= ENCLOD_MIN_DAY_SHARE * sorted(day_total[pid][x] for x in base_days)[len(base_days) // 2]]
        def h7(days):
            return sum(a["INTENZITA"] or 0 for a in rows_by_pid[pid]
                       if datetime.fromisoformat(a["TIMESTAMP"]).astimezone(TZ).date() in days
                       and datetime.fromisoformat(a["TIMESTAMP"]).astimezone(TZ).hour == 7) / max(1, len(days))
        regime = None
        if reg_days and base_days:
            b_day = sum(day_total[pid][d] for d in base_days) / len(base_days)
            r_day = sum(day_total[pid][d] for d in reg_days) / len(reg_days)
            regime = {"days": len(reg_days), "daily": round(r_day / b_day - 1, 3),
                      "h7": round(h7(set(reg_days)) / max(1e-9, h7(set(base_days))) - 1, 3)}
        stations.append({
            "name": name, "source": "enclod", "role": "excluded" if not_road else "calibration",
            "lon": round(lon, 6), "lat": round(lat, 6), "edges": edges, "mode": "max" if one_dir else "sum",
            "hourly": hourly, "days": ndays, "period": f"{ENCLOD_PERIOD[0]} - {ENCLOD_BASELINE_END - timedelta(days=1)}",
            "velkomoravska1p1": regime,
            "speed7": round(sum(m * b for m, b in zip(SPEED_MIDPOINTS, bands)) / sum(bands), 1) if sum(bands) else None,
            "note": (f"excluded: {not_road}; " if not_road else "") + (f"snapped to {e['name'] or 'unnamed road'}"
                                                             + ("" if named else " (nearest road, name not matched)")),
        })
    print(f"EnCLOD: {len(stations)} stations, {len(rows)} 15-min rows (autumn 2025)")
    return stations


# --------------------------------------------------------------------------- Invipo
def invipo_items():
    d = cached("invipo/items.json", lambda: post_json(f"{INVIPO}/items", {}))
    return [it for it in (d["data"] if isinstance(d, dict) else d)
            if it.get("operatingStatus") == "Active" and it.get("position")]


def signal_group(name):
    """Vehicle detector -> its signal group letter(s): 'DVA21', 'DVA21_va1', 'DVA 1', 'DVAvzd', 'DVAa' -> 'DVA';
    'DVB_F_J 1' (one detector shared by groups B, F, J) -> 'DVB_F_J'. None for non-vehicle detectors.
    CROSS naming: DV<group><position><lane>[_suffix]; positions along the lane count the same vehicles, so a
    group's volume is its largest cross-section (see group_volume), never the sum over positions."""
    m = re.match(r"^DV((?:[A-Z]_)*[A-Z])", name)
    return "DV" + m.group(1) if m else None


def group_volume(dets, axis, gap=30):
    """Detectors of one signal group sit at several positions along its lanes (upstream ... stop line).
    Cluster them by distance along the approach axis; each cluster is a cross-section of the group's lanes.
    Volume per hour = the largest cross-section sum (lower ones miss lanes or have failing detectors)."""
    ux, uy = math.cos(axis), math.sin(axis)
    proj = sorted(((x * ux + y * uy), hourly) for x, y, hourly in dets)
    clusters, last = [], None
    for d, hourly in proj:
        if last is None or d - last > gap:
            clusters.append([])
        clusters[-1].append(hourly)
        last = d
    out = []
    for h in range(24):
        sums = [sum(x[h] for x in c) for c in clusters if all(x[h] is not None for x in c)]
        out.append(max(sums) if sums else None)
    return out, len(clusters), max(len(c) for c in clusters)


def invipo_stations(net):
    stations, report = [], defaultdict(int)
    for it in invipo_items():
        iid = it["id"]
        layout = cached(f"invipo/layout_{iid}.json",
                        lambda: post_json(f"{INVIPO}/intersection-layout", {"itemId": iid}))
        loads = cached(f"invipo/loads_{iid}.json", lambda: post_json(f"{INVIPO}/reports/loads-summary", {
            "itemId": iid, "dataFrom": INVIPO_PERIOD[0], "dataTo": INVIPO_PERIOD[1],
            "from": 0, "to": 1440, "timePeriod": "workdays"}))
        if isinstance(layout, list):
            layout = layout[0] if layout else {}
        if not isinstance(loads, list) or not isinstance(layout, dict) or not layout.get("elements"):
            report["no layout or loads"] += 1
            continue
        # Mean weekday veh/h per detector and local hour (needs >= 4 of 6 ten-minute slots).
        # Each 10-min slot gives sum/min/max/avg over the period's workdays (values are veh/h = 6 x count).
        # Drop the single highest day (detector spikes up to 1,500 veh/h on a 30 veh/h lane occur), i.e. use
        # (sum - max) / (n - 1) with n = sum / avg days.
        slots = defaultdict(lambda: defaultdict(list))
        for r in loads:
            for k, v in r.items():
                if k not in ("from", "to") and isinstance(v, dict) and v.get("avg"):
                    n = round(v["sum"] / v["avg"])
                    robust = (v["sum"] - v["max"]) / (n - 1) if n >= 5 and v.get("max") is not None else v["avg"]
                    slots[k][r["from"] // 60].append(robust)
        det_hourly = {k: [sum(h[x]) / len(h[x]) if len(h.get(x, [])) >= 4 else None for x in range(24)]
                      for k, h in slots.items()}
        els = layout["elements"]
        cars = [e for e in els if e["type"] == "SignalGroup" and e["element"].startswith("SignalGroupCar")]
        ref = cars or els
        cx = sum(e["position"]["x"] for e in ref) / len(ref)
        cy = sum(e["position"]["y"] for e in ref) / len(ref)
        groups = defaultdict(list)  # signal group -> [(x, y, hourly)] in a north-up frame (y up)
        for e in els:
            if e["type"] != "Detector" or e["name"] not in det_hourly:
                continue
            g = signal_group(e["name"])
            hourly = det_hourly[e["name"]]
            if g and max((v for v in hourly if v is not None), default=0) > MAX_LANE_FLOW:
                report["single detector > 1900 veh/h dropped"] += 1
                continue
            if g:
                groups[g].append((e["position"]["x"] - cx, -(e["position"]["y"] - cy), hourly))
        if not groups:
            report["no vehicle detectors with data"] += 1
            continue
        # Approach edges: edges entering the junction (nodes within 45 m of the controller).
        lon, lat = it["position"]["coordinates"]
        px, py = net.m(lon, lat)
        dist = [(math.hypot(x - px, y - py), n) for n, (x, y) in enumerate(net.nodes)]
        junction = {n for d, n in dist if d < 45} or {min(dist)[1]}
        approaches = []
        for i, e in enumerate(net.edges):
            if e["v"] in junction and e["u"] not in junction:
                line = net.lines[i]
                p = line.interpolate(max(0.0, line.length - 40))
                approaches.append((i, math.atan2(p.y - py, p.x - px)))
        per_edge = defaultdict(list)
        group_bearing = {}
        for g, dets in groups.items():
            b = math.atan2(sum(y for _, y, _ in dets), sum(x for x, _, _ in dets))
            group_bearing[g] = b
            cands = sorted((angle_diff(b, ab), i) for i, ab in approaches if angle_diff(b, ab) < math.radians(40))
            if not cands:
                report["signal groups without matching approach"] += 1
                continue
            # Among near-equal bearings, prefer the higher-capacity road (slip lanes, service roads).
            close = [i for d, i in cands if d <= cands[0][0] + math.radians(15)]
            edge = max(close, key=lambda i: net.edges[i]["cap"])
            per_edge[edge].append((g, group_volume(dets, b)))
        for edge, tagged in per_edge.items():
            # Groups of one approach point the same way; a wide spread means several arms (often a controller
            # running two junctions) were matched to one road - the sum would be meaningless.
            bs = [group_bearing[g] for g, _ in tagged]
            spread = max(angle_diff(a, c) for a in bs for c in bs)
            if spread > math.radians(35):
                report["approach mixing several arms dropped"] += 1
                continue
            group_list = [gv for _, gv in tagged]
            hourly = [None if any(gv[h] is None for gv, _, _ in group_list) else round(sum(gv[h] for gv, _, _ in group_list))
                      for h in range(24)]
            lanes = sum(width for _, _, width in group_list)
            vals = [v for v in hourly if v is not None]
            if not vals or max(vals) < 20 or max(vals) / lanes > MAX_LANE_FLOW:
                report["implausible approach dropped"] += 1
                continue
            road_lanes = net.edges[edge].get("lanes", 1)
            if max(vals) > MAX_LANE_FLOW * road_lanes * 1.1:  # more than the mapped road can physically carry
                report["approach exceeding the mapped road dropped"] += 1
                continue
            ab = dict(approaches)[edge]
            p = net.lines[edge].interpolate(max(0.0, net.lines[edge].length - 25))
            unreliable = INVIPO_LAYOUT_UNRELIABLE.get(it["name"].split()[0])
            stations.append({
                "name": f"{it['name'].replace(', Olomouc', '')} · approach from {compass(ab)}",
                "source": "invipo",
                "role": "excluded" if unreliable else "validation" if it["name"].split()[0] in INVIPO_HOLDOUT
                else "calibration",
                "lon": round(p.x / net.kx, 6), "lat": round(p.y / net.ky, 6),
                "edges": [edge], "mode": "single", "hourly": hourly, "lanes": lanes,
                "note": (f"excluded: {unreliable}; " if unreliable else "")
                        + f"{len(group_list)} signal group(s), {lanes} lane(s) at the widest cross-section, "
                        f"on {net.edges[edge]['name'] or 'unnamed road'}",
            })
        report["junctions used"] += 1
    print(f"Invipo: {len(stations)} approach stations; {dict(report)}")
    return stations


def signal_positions():
    return [tuple(it["position"]["coordinates"]) for it in invipo_items()]


# --------------------------------------------------------------------------- RSD census 2025
def rsd_stations(net, area, region):
    minx, miny, maxx, maxy = region.bounds
    d = cached("rsd_census2025_region.json", lambda: get_json(RSD, {
        "geometry": f"{minx},{miny},{maxx},{maxy}", "geometryType": "esriGeometryEnvelope", "inSR": 4326,
        "spatialRel": "esriSpatialRelIntersects", "outFields": "CIS_SU,SV,PKOD_TR_K,PSILNICE,ZU,KU",
        "returnGeometry": "true", "outSR": 4326, "f": "json"}))
    stations, skipped = [], 0
    cordon = area.buffer(RSD_CORDON_KM / 111)
    for f in d["features"]:
        a = f["attributes"]
        path = f["geometry"]["paths"][0]
        line = LineString(path)
        mid = line.interpolate(0.5, normalized=True)
        inside = area.contains(mid)
        regional = (not inside and cordon.contains(mid) and region.contains(mid)
                    and str(a["PKOD_TR_K"]).strip() in RSD_REGIONAL_CLASSES)
        if not (inside or regional) or not a.get("SV"):
            continue
        edges = net.both_directions(LineString([net.m(x, y) for x, y in path]), max_dist=40 if inside else 25)
        if regional and not all(net.edges[e]["hwy"] in RSD_REGIONAL_HWY for e in edges):
            edges = []
        if len(edges) < 2 and not (edges and any(net.edges[e]["oneway"] for e in edges)):
            skipped += 1
            continue
        if regional and len(edges) < 2:  # dual carriageway: the census counts both
            skipped += 1
            continue
        hourly = empty_hours()
        hourly[7] = round(a["SV"] * RSD_WEEKDAY_FACTOR
                          * RSD_PEAK_SHARE.get(str(a["PKOD_TR_K"]).strip(), RSD_PEAK_SHARE_DEFAULT))
        road = str(a["PSILNICE"]).strip()
        stations.append({
            "name": f"ŘSD {a['CIS_SU']} · road {road} ({a['ZU'].strip()} – {a['KU'].strip()})" + (" · regional" if regional else ""),
            "source": "rsd",
            "role": "validation" if a["CIS_SU"] in RSD_HOLDOUT or (regional and int(re.sub(r"\D", "", a["CIS_SU"])) % 5 == 0)
            else "calibration",
            "lon": round(mid.x, 6), "lat": round(mid.y, 6),
            "edges": edges, "mode": "sum", "hourly": hourly,
            "note": f"2025 census: {a['SV']} vehicles/day (annual average) × {RSD_WEEKDAY_FACTOR} autumn working day "
                    f"× TP 189 07–08 share",
        })
    print(f"RSD 2025: {len(stations)} sections matched, {skipped} skipped (no edge pair)")
    return stations


# --------------------------------------------------------------------------- Telraam
def telraam_stations(net):
    stations = []
    for seg, name in TELRAAM_SEGMENTS.items():
        geo = cached(f"telraam/segment_{seg}.json", lambda: get_json(f"https://telraam.net/api/segments/id/{seg}"))
        if not geo.get("features"):
            print(f"Telraam segment {seg}: no geometry, skipped")
            continue
        path = geo["features"][0]["geometry"]["coordinates"][0]
        by_hour = defaultdict(list)
        day = TELRAAM_PERIOD[0]
        while day <= TELRAAM_PERIOD[1]:
            if day.weekday() < 5:
                ds = day.isoformat()
                d = cached(f"telraam/{seg}_{ds}.json", lambda: get_json(
                    f"https://telraam.net/api/measurements-24-hour-chart-direction/segments/{seg}/{ds}/{ds}"))
                data = d.get("data") if isinstance(d, dict) else None
                series = [data.get(k) for k in ("car_rgt", "car_lft", "heavy_rgt", "heavy_lft")] if isinstance(data, dict) else []
                if series and all(isinstance(x, list) and len(x) == 24 for x in series):  # complete days only
                    for h in range(24):
                        by_hour[h].append(sum(x[h] for x in series))
            day += timedelta(days=1)
        # The camera sees nothing in the dark: keep hours with traffic on most days.
        hourly = [round(sum(v) / len(v)) if v and sum(x > 0 for x in v) >= 0.8 * len(v) else None
                  for v in (by_hour[h] for h in range(24))]
        edges = net.both_directions(LineString([net.m(x, y) for x, y in path]))
        if not edges:
            continue
        mid = LineString(path).interpolate(0.5, normalized=True)
        stations.append({"name": name, "source": "telraam", "role": "validation",
                         "lon": round(mid.x, 6), "lat": round(mid.y, 6), "edges": edges,
                         "mode": "sum" if len(edges) == 2 else "single", "hourly": hourly,
                         "note": "camera count, daylight hours only"})
    print(f"Telraam: {len(stations)} sites")
    return stations
