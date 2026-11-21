"""Workstream F: 24-hour average-weekday car-driver trip set for Olomouc from open sources (no fitting to counts).

  pipeline/inputs/demand/          pinned inputs + lock.json (sources.py), params.json (survey values, assumptions)
  data/raw/demand/                 raw responses behind the pinned inputs
  data/work/net/build/             the SUMO network (workstream B; read only, rerun this after it changes)
  data/work/archive/, public/data/{sensors,events}.json   counts for the departure profile, minus held-out sensors
  data/work/demand/zones.json      zone id -> name, kind internal|gateway (type road|village), lon/lat, weighted
                                   source/sink edges, indicators
  data/work/demand/taz.xml         SUMO TAZ with tazSource/tazSink weights
  data/work/demand/trips.xml       SUMO trips with from/to edges, fromTaz/toTaz, sorted by depart (seed fixed)
  data/work/demand/summary.json    totals by hour and kind, profile, segments, gateways, checks, sources

Exits with status 1 after writing the outputs if a check fails.
Usage (from closure-simulator/): uv run --directory pipeline python -m demand [--offline]
"""
import argparse
import csv
import hashlib
import io
import json
import sys
import time
from collections import Counter
from importlib.metadata import version

import duckdb
import truststore

from archive.common import sql_str
from network.audit import rings
from network.build import digest

from . import (ARCHIVE, ARCHIVE_MANIFEST, EVENTS, NET_DIR, PIPELINE, SEED, SENSORS, WORK, gravity, model, profile,
               sources)
from .gravity import calibrate_beta, mean_distance, skims
from .zones import Net, internal_zones, match_rsd, metres, road_gateways, to_line, village_zones

BOUNDARY = PIPELINE / "inputs" / "osm" / "olomouc-boundary.json"
DETOUR = 1.3  # route / straight-line length for the few small-flow municipalities without an OSRM route
SUM_TOLERANCE = 1e-6


def check(id_, label, value, target, ok):
    return {"id": id_, "label": label, "value": value, "target": target, "pass": bool(ok)}


def sha256_file(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def rsd_sections():
    con = duckdb.connect()
    rows = con.execute(f"""SELECT CIS_SU, trim(PSILNICE), PKOD_TR_K, O, geometry
                           FROM read_parquet({sql_str(ARCHIVE / 'rsd_census2025.parquet')}) ORDER BY CIS_SU""")
    out = []
    for sid, road, cls, cars, geom in rows.fetchall():
        g = json.loads(geom)
        lines = g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]
        out.append({"id": sid, "road": road, "class": cls, "cars": cars or 0, "lines": lines})
    return out


def assign_external(municipalities, routes, village_ids, internal_codes, gateways, centre):
    """{municipality code: (zone id, route km)}, and the codes left out with a reason. A municipality is its village
    zone if it has one, else the road gateway nearest to its route's approach to the extract, else (route starting
    inside the extract) the road gateway nearest to it; unrouted ones take the zone of the nearest routed one."""
    road = [g for g in gateways if g["type"] == "road"]
    assigned, left = {}, {}
    for code, m in sorted(municipalities.items()):
        p = (float(m["lon"]), float(m["lat"]))
        if f"v{code}" in village_ids:
            assigned[code] = (f"v{code}", routes[code]["km"] if code in routes else metres(p, centre) * DETOUR / 1e3)
        elif code in internal_codes:
            left[code] = internal_codes[code]
        elif code in routes and routes[code]["approach"]:
            line = [routes[code]["approach"]]
            g = min(road, key=lambda g: (min(to_line(q, line) for q in g["points"]), g["id"]))
            assigned[code] = (g["id"], routes[code]["km"])
        elif code in routes:
            g = min(road, key=lambda g: (min(metres(q, p) for q in g["points"]), g["id"]))
            assigned[code] = (g["id"], routes[code]["km"])
    routed = sorted(c for c in assigned if c in routes)
    for code, m in sorted(municipalities.items()):
        if code in assigned or code in left:
            continue
        p = (float(m["lon"]), float(m["lat"]))
        near = min(routed, key=lambda c: (metres(p, (float(municipalities[c]["lon"]),
                                                     float(municipalities[c]["lat"]))), c))
        assigned[code] = (assigned[near][0], metres(p, centre) * DETOUR / 1e3)
    return assigned, left


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--offline", action="store_true", help="use only pinned inputs and the raw cache")
    args = ap.parse_args(argv)
    t0 = time.perf_counter()
    if not args.offline:
        truststore.inject_into_ssl()
    paths, lock = sources.pinned(args.offline)
    params = json.loads(paths["params.json"].read_text())
    box = sources.bbox()
    city = rings(BOUNDARY)

    net = Net(NET_DIR)
    centre = sources.CENTRE
    internal = internal_zones(net, paths["microzones.geojson"])
    gateways, skipped_gateways = road_gateways(net, box, centre)
    notes = match_rsd(gateways, rsd_sections(), params["rsdMatch"])
    flows = model.commuters(paths["commuting-olomouc.csv"].read_text())
    places = {r["code"]: r for r in csv.DictReader(io.StringIO(paths["municipalities.tsv"].read_text()),
                                                   delimiter="\t")}
    villages = [v for v in json.loads(paths["villages.json"].read_text()) if v["code"] in flows]
    village, skipped_villages = village_zones(net, villages, city, internal)
    routes = json.loads(paths["routes.json"].read_text())["routes"]
    missing = {c: f for c, f in flows.items() if c not in places}
    internal_codes = {v["code"]: f"its admin centre lies in {v['reason'].rsplit(' ', 1)[-1]}; residents are internal"
                      for v in skipped_villages if v["reason"].startswith("inside internal zone")}
    assigned, left = assign_external({c: places[c] for c in flows if c in places}, routes,
                                     {v["id"] for v in village}, internal_codes, gateways, centre)
    print(f"network: {len(net.edges)} edges, main component {len(net.main)}; zones: {len(internal)} internal, "
          f"{len(gateways)} road gateways, {len(village)} villages ({time.perf_counter() - t0:.0f} s)",
          file=sys.stderr)

    empty = [z["id"] for z in internal if not z["sources"]]
    if empty:
        raise RuntimeError(f"internal zones without loading edges: {empty}")
    zones = internal + gateways + village
    index = {z["id"]: i for i, z in enumerate(zones)}
    ext = gateways + village
    ii = [index[z["id"]] for z in internal]
    ee = [index[z["id"]] for z in ext]

    # trip generation
    rate, car, driver = (params[k]["value"] for k in ("tripRatePerPerson", "carModeShare", "driverShareOfCarTrips"))
    bins = params["tripLength"]["bins"]
    school_share = params["schoolCommuterCarDriverShare"]["value"]
    c_in, c_out = Counter(), Counter()
    for code, (zid, km) in assigned.items():
        work_share = model.car_share(km, bins) * driver
        f = flows[code]
        c_in[zid] += f["in"]["work"] * work_share + f["in"]["school"] * school_share
        c_out[zid] += f["out"]["work"] * work_share + f["out"]["school"] * school_share
    residents = [z["residents"] for z in internal]
    day_pop = [z["dayPopulation"] for z in internal]
    residents_trips = sum(residents) * rate * car * driver
    internal_trips = residents_trips - 2 * sum(c_out.values())
    hb = 2 * params["returnHomeShare"]["value"]
    weekday, through_share = params["rsdWeekdayFactor"]["value"], params["throughShare"]["values"]
    for g in gateways:
        g["cordonCars"] = g["rsd"]["cars"] * g["rsdShare"] * weekday if g["rsd"] else None
        g["commuteTrips"] = 2 * (c_in[g["id"]] + c_out[g["id"]])
        rest = max(g["cordonCars"] - g["commuteTrips"], 0.0) if g["rsd"] else 0.0
        g["throughTrips"] = rest * through_share.get(g["cls"], 0.0)
        g["otherTrips"] = rest - g["throughTrips"]
    for v in village:
        v["commuteTrips"] = 2 * (c_in[v["id"]] + c_out[v["id"]])
    top = {}
    for code, (zid, _) in sorted(assigned.items(), key=lambda kv: -sum(s["work"] + s["school"]
                                                                       for s in flows[kv[0]].values())):
        if len(top.setdefault(zid, [])) < 5:
            top[zid].append(places[code]["name"])

    # distribution
    t_skim, d_skim = skims(net, zones)
    print(f"skims: {len(zones)}x{len(zones)} ({time.perf_counter() - t0:.0f} s)", file=sys.stderr)
    t_int = [[t_skim[i][j] for j in ii] for i in ii]
    d_int = [[d_skim[i][j] for j in ii] for i in ii]

    def internal_matrices(beta):
        out, _ = model.gravity(model.scale(residents, internal_trips * hb / 2), day_pop, t_int, beta)
        nhb, _ = model.gravity(model.scale(day_pop, internal_trips * (1 - hb)), day_pop, t_int, beta)
        return [out, nhb]

    max_km = params["internalTripMaxKm"]["value"]
    target = model.target_length(bins, max_km)
    beta, achieved = calibrate_beta(target, internal_matrices, d_int)
    hb_out, nhb = internal_matrices(beta)

    sub = lambda rows, cols: [[t_skim[i][j] for j in cols] for i in rows]  # noqa: E731
    in_prod = [c_in[z["id"]] for z in ext]
    com_in, _ = model.gravity(in_prod, day_pop, sub(ee, ii), beta)
    com_out, _ = model.gravity(model.scale(residents, sum(c_out.values())), [c_out[z["id"]] for z in ext],
                               sub(ii, ee), beta)
    other_in, _ = model.gravity([g.get("otherTrips", 0.0) / 2 for g in ext], day_pop, sub(ee, ii), beta)
    thr = [g.get("throughTrips", 0.0) / 2 for g in ext]
    mask = [[0.0 if a == b else 1.0 for b in range(len(ext))] for a in range(len(ext))]
    through, _ = model.gravity(thr, thr, sub(ee, ee), 0.0, mask)

    def tr(m):
        return [list(col) for col in zip(*m)]

    sensor, profile_report = sensor_profile()
    outward, back, allday = model.hour_profiles(sensor, params["returnHomeByHour"]["values"])
    segments = [  # (id, kind, rows, cols, matrix, hour profile, targets for the sum check)
        ("internal home-based outward", ii, ii, hb_out, outward),
        ("internal home-based return", ii, ii, tr(hb_out), back),
        ("internal non-home-based", ii, ii, nhb, allday),
        ("in-commuting to work/school", ee, ii, com_in, outward),
        ("in-commuting return", ii, ee, tr(com_in), back),
        ("out-commuting to work/school", ii, ee, com_out, outward),
        ("out-commuting return", ee, ii, tr(com_out), back),
        ("other external inbound", ee, ii, other_in, allday),
        ("other external outbound", ii, ee, tr(other_in), allday),
        ("through", ee, ee, through, allday),
    ]
    sums = {
        "internal home-based outward": (model.scale(residents, internal_trips * hb / 2), model.scale(
            day_pop, internal_trips * hb / 2)),
        "internal non-home-based": (model.scale(day_pop, internal_trips * (1 - hb)),) * 2,
        "in-commuting to work/school": (in_prod, model.scale(day_pop, sum(in_prod))),
        "out-commuting to work/school": (model.scale(residents, sum(c_out.values())), [c_out[z["id"]] for z in ext]),
        "through": (thr, thr),
    }
    sum_error = 0.0
    for name, rows_, cols, m, _ in segments:
        if name in sums:
            p, a = sums[name]
            for i, row in enumerate(m):
                if p[i] > 0:
                    sum_error = max(sum_error, abs(sum(row) - p[i]) / p[i])
            for j in range(len(cols)):
                if a[j] > 0:
                    sum_error = max(sum_error, abs(sum(r[j] for r in m) - a[j]) / a[j])

    hourly = [Counter() for _ in range(24)]
    for _, rows_, cols, m, prof in segments:
        for a, i in enumerate(rows_):
            for b, j in enumerate(cols):
                if m[a][b] > 0:
                    for h in range(24):
                        hourly[h][(zones[i]["id"], zones[j]["id"])] += m[a][b] * prof[h]
    od = model.integer_od([dict(h) for h in hourly])
    rows = model.trips(od, zones, SEED)
    print(f"{len(rows)} trips ({time.perf_counter() - t0:.0f} s)", file=sys.stderr)

    WORK.mkdir(parents=True, exist_ok=True)
    model.write_trips(rows, WORK / "trips.xml")
    model.write_taz(zones, WORK / "taz.xml")
    (WORK / "zones.json").write_text(json.dumps(zones_doc(zones), ensure_ascii=False, separators=(",", ":")) + "\n")

    kind_of = {z["id"]: z["kind"] for z in zones}

    def kind(o, d):
        return {("internal", "internal"): "internal", ("gateway", "internal"): "inbound",
                ("internal", "gateway"): "outbound", ("gateway", "gateway"): "through"}[(kind_of[o], kind_of[d])]
    by_hour = [Counter() for _ in range(24)]
    for depart, o, d, _, _ in rows:
        by_hour[int(depart // 3600)][kind(o, d)] += 1
    daily = sum(sum(h.values()) for h in od)
    checks = [
        check("zones_have_edges", "Každá zóna má zdrojové i cílové úseky", sum(bool(z["sources"]) and bool(z["sinks"])
              for z in zones), len(zones), all(z["sources"] and z["sinks"] for z in zones)),
        check("gravity_sums", "Gravitační model: největší relativní odchylka součtů řádků/sloupců od produkcí/atrakcí",
              float(f"{sum_error:.2e}"), f"≤ {SUM_TOLERANCE}", sum_error <= SUM_TOLERANCE),
        check("profile_sums", "Součet cest po hodinách = denní součet = počet cest v trips.xml",
              sum(sum(h.values()) for h in by_hour), daily, sum(sum(h.values()) for h in by_hour) == daily
              == len(rows)),
        check("mean_internal_km", "Průměrná délka vnitřní cesty autem (km) odpovídá průzkumu PUMMO",
              round(achieved, 3), round(target, 3), abs(achieved - target) < 0.01),
    ]
    summary = {
        "title": "Poptávka – průměrný pracovní den, řidiči osobních aut (apriorní odhad, nekalibrováno)",
        "command": "uv run --directory pipeline python -m demand --offline",
        "sumo": version("eclipse-sumo"), "netSha256": digest(NET_DIR / "net.net.xml"), "seed": SEED,
        "calibrated": False,
        "totals": {"trips": len(rows), "byKind": {k: sum(h[k] for h in by_hour) for k in model.KINDS},
                   "dailyFractional": round(sum(sum(h.values()) for h in hourly), 1)},
        "byHour": [{"hour": h, **{k: by_hour[h][k] for k in model.KINDS}, "total": sum(by_hour[h].values())}
                   for h in range(24)],
        "profile": profile_report | {"returnHomeShare": params["returnHomeByHour"]["values"],
                                     "outward": rounded(outward), "return": rounded(back), "allDay": rounded(allday)},
        "generation": {
            "residents": round(sum(residents)), "dayPopulation": round(sum(day_pop)),
            "residentsCarDriverTrips": round(residents_trips), "internalTrips": round(internal_trips),
            "homeBasedShare": hb, "inCommuters": round(sum(f["in"]["work"] + f["in"]["school"]
                                                           for f in flows.values())),
            "outCommuters": round(sum(f["out"]["work"] + f["out"]["school"] for f in flows.values())),
            "inCommuteCarTrips": round(sum(c_in.values())), "outCommuteCarTrips": round(sum(c_out.values())),
            "municipalities": {"withDailyCommuters": len(flows), "assigned": len(assigned),
                               "routedOsrm": sum(1 for c in assigned if c in routes),
                               "leftOut": [{"code": c, "name": places[c]["name"], "reason": r}
                                           for c, r in sorted(left.items())],
                               "noPosition": [{"code": c, "dailyCommuters": round(sum(
                                   s["work"] + s["school"] for s in f.values()), 1)}
                                   for c, f in sorted(missing.items())]},
        },
        "distribution": {
            "impedance": " ".join(gravity.__doc__.split("Impedance: ")[1].split("Deterrence")[0].split()),
            "deterrence": "exp(-beta * minutes)", "beta": round(beta, 5),
            "betaFrom": f"mean length of PUMMO car trips up to {max_km} km (band midpoints) = internal mean distance",
            "targetMeanKm": round(target, 3), "achievedMeanKm": round(achieved, 3),
            "meanInternalMinutes": round(mean_distance([hb_out, nhb], t_int), 2),
            "throughDeterrence": "none (any other gateway, no U-turn)",
        },
        "segments": [{"id": name, "trips": round(sum(map(sum, m)), 1)} for name, _, _, m, _ in segments],
        "gateways": [{"id": g["id"], "name": g["name"], "class": g["cls"], "lon": round(g["centre"][0], 6),
                      "lat": round(g["centre"][1], 6),
                      "rsd": {"section": g["rsd"]["id"], "road": g["rsd"]["road"], "aadtCars": g["rsd"]["cars"],
                              "share": round(g["rsdShare"], 3)} if g["rsd"] else None,
                      "cordonCarsWeekday": round(g["cordonCars"]) if g["cordonCars"] is not None else None,
                      "commuteTrips": round(g["commuteTrips"]), "topMunicipalities": top.get(g["id"], []),
                      "otherTrips": round(g["otherTrips"]),
                      "throughTrips": round(g["throughTrips"]),
                      "commuteExceedsCordon": bool(g["rsd"] and g["commuteTrips"] > g["cordonCars"])}
                     for g in gateways],
        "skippedGateways": skipped_gateways,
        "villages": {"zones": [{"id": v["id"], "name": v["name"], "commuteTrips": round(v["commuteTrips"]),
                                "loadingEdges": len(v["sources"])}
                               for v in village], "skipped": skipped_villages},
        "rsdNotes": notes,
        "checks": checks,
        "sources": sources_report(lock, params),
        "assumptions": [f"{k}: {v['assumption']}" for k, v in params.items()
                        if isinstance(v, dict) and "assumption" in v] + [
            f"Municipalities with fewer than {sources.MIN_ROUTED} daily commuters take the zone of the nearest routed "
            f"municipality and a route length of {DETOUR} x the straight line to the centre.",
            "Cars only (ŘSD class O); vans (DOD) and heavy vehicles are not in this trip set.",
            "In-commuters' own trips inside the city during the day and residents' non-commuting trips leaving the "
            "city are not modelled separately; the latter are part of the gateway remainder."],
    }
    (WORK / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1) + "\n")
    for c in checks:
        print(f"{'PASS' if c['pass'] else 'FAIL'} {c['id']}: {c['value']} (target {c['target']})")
    print(f"trips {len(rows)}: " + ", ".join(f"{k} {v}" for k, v in summary["totals"]["byKind"].items())
          + f"; beta {beta:.4f}/min; {time.perf_counter() - t0:.0f} s")
    if not all(c["pass"] for c in checks):
        sys.exit(1)


def sensor_profile():
    rows, held_out, asked = profile.archive_rows(ARCHIVE, SENSORS, EVENTS)
    shares, days, dropped = profile.sensor_shares(rows, held_out)
    sensor = profile.combine(shares)
    return sensor, {
        "method": " ".join(profile.__doc__.split()), "sensor": rounded(sensor),
        "sensors": [{"id": s, "days": days[s]} for s in sorted(shares)], "asked": asked,
        "heldOutUnitsDropped": dropped,
        "heldOutSource": {"file": "public/data/events.json", "sha256": sha256_file(EVENTS),
                          "heldOutSensors": len(held_out)},
        "sensorsJsonSha256": sha256_file(SENSORS)}


def rounded(v):
    return [round(x, 5) for x in v]


def sources_report(lock, params):
    out = [{"id": name, **{k: v for k, v in meta.items() if k != "pinned"}, "file": f"pipeline/inputs/demand/{name}"}
           for name, meta in lock["files"].items()]
    out += [{"id": k, **v} for k, v in params["sources"].items()]
    manifest = json.loads(ARCHIVE_MANIFEST.read_text())["feeds"]
    for feed, table in (("enclod", "enclod_counts"), ("invipo", "invipo_detector_data"), ("rsd", "rsd_census2025")):
        t = next(t for t in manifest[feed]["tables"] if t["name"] == table)
        out.append({"id": f"archive:{table}", "file": t["path"], "sha256": t["sha256"], "rows": t["rows"],
                    "url": manifest[feed]["sources"][0], "licence": manifest[feed]["licence"]})
    out.append({"id": "network", "file": "data/work/net/build/net.net.xml", "sha256": digest(NET_DIR / "net.net.xml"),
                "note": "workstream B; sha256 without netconvert's header comment"})
    return out


def zones_doc(zones):
    def edges(w):
        return [{"edge": e, "weight": round(x, 6)} for e, x in model.normalised(w).items()]
    out = {}
    for z in zones:
        d = {"name": z["name"], "kind": z["kind"], "lon": round(z["centre"][0], 6), "lat": round(z["centre"][1], 6)}
        if z["kind"] == "internal":
            d |= {"residents": z["residents"], "dayPopulation": z["dayPopulation"]}
        else:
            d["type"] = z["type"]
            if z["type"] == "road":
                d |= {"class": z["cls"], "rsdSection": z["rsd"]["id"] if z["rsd"] else None}
            else:
                d["municipality"] = z["code"]
        d |= {"sources": edges(z["sources"]), "sinks": edges(z["sinks"])}
        out[z["id"]] = d
    return {"about": "Zones of the demand prior (python -m demand). Weights sum to 1 per zone and list.",
            "netSha256": digest(NET_DIR / "net.net.xml"), "zones": out}


if __name__ == "__main__":
    main()
