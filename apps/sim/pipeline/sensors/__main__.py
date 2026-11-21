"""Milestone 3 · C: match the archived sensors and signal controllers to the SUMO network.

Inputs, read-only: data/work/archive/*.parquet, data/raw/archive/invipo/ and pipeline/inputs/archive-manifest.json
(workstream A); data/work/net/build/geo.{nod,edg}.xml, public/data/network.geojson (main component) and the pinned
OSM extract (signal nodes, for the reasons) from workstream B.
Outputs: public/data/sensors.json (format in PLAN.md) and data/work/sensors/invipo-detectors.json (the Invipo
detector ids behind each approach sensor, and the detectors that are not vehicle detectors).

While A is still archiving Invipo (no manifest entry yet), Invipo coverage comes from the raw responses on disk and
the check `invipo_archive_complete` fails; it is informational. Exits with status 1 after writing if any other check
fails. Usage (from closure-simulator/): uv run --directory pipeline python -m sensors
"""
import csv
import gzip
import io
import json
import sys
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict

import duckdb

from archive import invipo as archive_invipo
from archive.common import sql_str

from . import ARCHIVE, NET, OUT, PIPELINE, RAW, ROOT, WORK
from .enclod import directions, match_profile
from .invipo import MAX_HEADING, match_controller
from .lines import Line, match_line
from .net import Net

MANIFEST = PIPELINE / "inputs" / "archive-manifest.json"
NETWORK = ROOT / "public" / "data" / "network.geojson"
EVENTS = ROOT / "public" / "data" / "events.json"
OSM = PIPELINE / "inputs" / "osm" / "olomouc-roads.osm.xml.gz"
RSD_CLASSES = {"motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link", "secondary",
               "secondary_link", "tertiary", "tertiary_link"}  # census roads are motorways and class I-III roads
INFORMATIONAL = {"invipo_archive_complete"}


def snap_json(net, snap, heading_error):
    lon, lat = net.lonlat(snap.x, snap.y)
    return {"lon": lon, "lat": lat, "distanceM": round(snap.dist, 1),
            "headingErrorDeg": None if heading_error is None else round(heading_error, 1)}


def sensor(id_, source, kind, name, lon, lat, edges=(), snap=None, reason=None, controller=None, coverage=None):
    return {"id": id_, "source": source, "kind": kind, "name": name, "lon": round(lon, 6), "lat": round(lat, 6),
            "controller": controller, "status": "rejected" if reason else "matched", "reason": reason,
            "edges": list(edges) if not reason else [], "snap": snap, "coverage": coverage}


def span(lo, hi):
    return {"from": str(lo), "to": str(hi)} if lo else None


def enclod_sensors(con, net):
    stats = {pid: (vin, vout, lo, hi) for pid, vin, vout, lo, hi in con.execute(f"""
        SELECT "PROFIL_ID", sum(abs("VJEZD")), sum(abs("VYJEZD")), min(ts)::DATE, max(ts)::DATE
        FROM '{ARCHIVE}/enclod_counts.parquet' GROUP BY 1""").fetchall()}
    out = []
    for pid, name, lon, lat in con.execute(f"""SELECT "ID", "NAZEV", geom_lon, geom_lat
                                              FROM '{ARCHIVE}/enclod_profiles.parquet' ORDER BY "ID" """).fetchall():
        sid = f"enclod:{pid}"
        if pid not in stats:
            out.append(sensor(sid, "enclod", "profile", name, lon, lat,
                              reason="Profil nemá v archivu žádné záznamy, směry ani pokrytí nelze určit."))
            continue
        vin, vout, lo, hi = stats[pid]
        m = match_profile(net, *net.xy(lon, lat), directions(vin, vout))
        out.append(sensor(sid, "enclod", "profile", name, lon, lat, m["edges"],
                          m["snap"] and snap_json(net, m["snap"], None), m["reason"], coverage=span(lo, hi)))
    return out


def osm_signals(net):
    """(osm id, x, y) of nodes tagged as traffic signals in the pinned extract."""
    found = []
    with gzip.open(OSM) as f:
        for _, el in ET.iterparse(f):
            if el.tag == "node":
                tags = {t.get("k"): t.get("v") for t in el.iter("tag")}
                if tags.get("highway") == "traffic_signals" or tags.get("crossing") == "traffic_signals":
                    found.append((el.get("id"), *net.xy(float(el.get("lon")), float(el.get("lat")))))
            if el.tag in ("node", "way", "relation"):
                el.clear()
    return found


def invipo_state(con, manifest):
    """Per (item, detector) (first, last) UTC date, rows/span of the archive, and whether it is complete."""
    if "invipo" in manifest.get("feeds", {}):
        src = ("SELECT item_id AS item, detector_id AS det, interval_start AS t "
               f"FROM '{ARCHIVE}/invipo_detector_data.parquet'")
    else:
        files = sorted((RAW / "invipo" / "detector-data").glob("*/*.json.gz"))
        src = ("SELECT itemId AS item, detectorId AS det, intervalStart AS t FROM read_json(["
               + ", ".join(sql_str(p) for p in files) + "], format='array', columns={itemId: 'VARCHAR', "
               "detectorId: 'BIGINT', intervalStart: 'TIMESTAMPTZ'})")
    con.execute(f"CREATE OR REPLACE TEMP TABLE inv AS {src}")
    per = {(i, d): (lo, hi) for i, d, lo, hi in con.execute(
        "SELECT item, det, min(t)::DATE, max(t)::DATE FROM inv GROUP BY 1, 2").fetchall()}
    rows, lo, hi = con.execute("SELECT count(*), min(t)::DATE, max(t)::DATE FROM inv").fetchone()
    items = json.loads(gzip.decompress((RAW / "invipo" / "items.json.gz").read_bytes()))
    chunks = list(archive_invipo.chunks())
    done = sum(all((RAW / "invipo" / "detector-data" / str(first) / f"{it['id']}.json.gz").exists() for it in items)
               for first, _ in chunks)
    return per, {"rows": rows, "from": lo, "to": hi, "chunks": done, "of": len(chunks),
                 "complete": "invipo" in manifest.get("feeds", {})}


def invipo_sensors(net, coverage):
    items = json.loads(gzip.decompress((RAW / "invipo" / "items.json.gz").read_bytes()))
    signals = osm_signals(net)
    controllers, sensors, detail = [], [], []
    for it in sorted(items, key=lambda i: i["id"]):
        layout = json.loads(gzip.decompress((RAW / "invipo" / "layout" / f"{it['id']}.json.gz").read_bytes()))
        layout = (layout[0] if layout else {}) if isinstance(layout, list) else layout
        ctrl, found, skipped = match_controller(net, it, layout, signals)
        controllers.append(ctrl)
        for s in found:
            dets = s.pop("detectors")
            spans = [coverage[(it["id"], d)] for d in dets if (it["id"], d) in coverage]
            s["coverage"] = span(min(a for a, _ in spans), max(b for _, b in spans)) if spans else None
            s["members"] = [f"invipo:{it['id']}:{d}" for d in dets]  # detector ids as in events.json
            detail.append({"sensor": s["id"], "itemId": it["id"], "detectorIds": dets})
            sensors.append(s)
        if skipped:
            detail.append({"sensor": None, "itemId": it["id"], "skipped": skipped,
                           "reason": "není detektor vozidel (DT tramvaj, DP chodci, DC cyklisté, DK výjezd, jiné)"})
    return controllers, sensors, detail


def line_sensor(net, id_, source, kind, name, geometry, classes=None, coverage=None, reason=None):
    parts = [[net.xy(lon, lat) for lon, lat in p] for p in json.loads(geometry)["coordinates"]]
    pts = max(parts, key=lambda p: Line(p).length)  # the longest part of a MultiLineString
    m = match_line(net, pts, classes)
    lon, lat = net.lonlat(*m["point"])
    if reason or "reason" in m:
        return sensor(id_, source, kind, name, lon, lat, reason=reason or m["reason"], coverage=coverage)
    snaps = m["snaps"]
    worst = max(snaps, key=lambda s: s.dist)
    return sensor(id_, source, kind, name, lon, lat, [s.edge for s in snaps],
                  {**snap_json(net, snaps[0], m["headingError"]), "distanceM": round(worst.dist, 1)},
                  coverage=coverage)


def telraam_sensors(con, net):
    cover = {seg: (lo, hi) for seg, lo, hi in con.execute(f"""
        SELECT segment_id, min(hour_start)::DATE, max(hour_start)::DATE FROM '{ARCHIVE}/telraam_hourly.parquet'
        WHERE car IS NOT NULL AND uptime > 0 GROUP BY 1""").fetchall()}
    return [line_sensor(net, f"telraam:{seg}", "telraam", "segment", f"Telraam · {name}", geom,
                        coverage=span(*cover.get(seg, (None, None))))
            for seg, name, geom in con.execute(f"""SELECT segment_id, name, geometry
                                                 FROM '{ARCHIVE}/telraam_segments.parquet' ORDER BY 1""").fetchall()]


def rsd_sensors(con, net):
    out = []
    for cis, road, sv, zu, ku, geom in con.execute(f"""SELECT "CIS_SU", "PSILNICE", "SV", "ZU", "KU", geometry
                                                    FROM '{ARCHIVE}/rsd_census2025.parquet' ORDER BY 1""").fetchall():
        name = f"ŘSD {cis} · silnice {road.strip()} ({zu.strip()} – {ku.strip()})"
        out.append(line_sensor(net, f"rsd:{cis}", "rsd", "section", name, geom, RSD_CLASSES,
                               reason=None if sv else "Sčítání 2025 u úseku neuvádí intenzitu (SV je 0 nebo chybí)."))
    return out


def reject(s, reason):
    s.update(status="rejected", reason=reason, edges=[])


def off_network(sensors, linked):
    for s in sensors:
        cut = [e for e in s["edges"] if e not in linked]
        if s["status"] == "matched" and cut:
            reject(s, f"Hrana {', '.join(cut)} není orientovanou cestou spojena s hlavní souvislou sítí "
                      "(nelze na ni dojet ani z ní odjet).")


def conflicts(sensors):
    """[(source, edge, [sensor ids])] where matched sensors of one source share a directed edge."""
    claims = defaultdict(list)
    for s in sensors:
        if s["status"] == "matched":
            for e in s["edges"]:
                claims[s["source"], e].append(s["id"])
    return [(src, e, ids) for (src, e), ids in sorted(claims.items()) if len(ids) > 1]


def resolve_conflicts(sensors):
    """A directed edge belongs to the sensor of its source that sits closest to it; the others are rejected."""
    order = sorted((s for s in sensors if s["status"] == "matched"), key=lambda s: (s["snap"]["distanceM"], s["id"]))
    owner = {}
    for s in order:
        taken = [(e, owner[s["source"], e]) for e in s["edges"] if (s["source"], e) in owner]
        if taken:
            reject(s, "Stejnou orientovanou hranu už má bližší senzor téhož zdroje: "
                      + ", ".join(f"{e} ({o})" for e, o in taken) + ".")
            continue
        for e in s["edges"]:
            owner[s["source"], e] = s["id"]


def archive_rows(manifest, invipo):
    rows = []
    for feed, e in manifest.get("feeds", {}).items():
        timed = [t for t in e.get("tables", []) if t.get("time_column")]
        if timed or e.get("tables"):
            t = max(timed, key=lambda t: t["rows"]) if timed else e["tables"][0]
            rows.append({"feed": feed, "rows": t["rows"], "from": (t["min_utc"] or "")[:10] or None,
                         "to": (t["max_utc"] or "")[:10] or None, "sha256": t["sha256"], "licence": e["licence"]})
        else:  # GTFS kept as a zip: rows = trips, span = feed_info validity (local service dates)
            f = e["files"][0]
            with zipfile.ZipFile(ROOT / f["path"]) as z:
                info = next(csv.DictReader(io.TextIOWrapper(z.open("feed_info.txt"), "utf-8-sig")))
            lo, hi = (f"{d[:4]}-{d[4:6]}-{d[6:]}" for d in (info["feed_start_date"], info["feed_end_date"]))
            rows.append({"feed": feed, "rows": f["rows"]["trips.txt"], "from": lo, "to": hi, "sha256": f["sha256"],
                         "licence": e["licence"]})
    if not invipo["complete"]:
        rows.append({"feed": "invipo", "rows": invipo["rows"], "from": str(invipo["from"]), "to": str(invipo["to"]),
                     "sha256": None, "licence": archive_invipo.SOURCE["licence"]})
    return rows


def check(id_, label, value, target, ok):
    return {"id": id_, "label": label, "value": value, "target": target, "pass": bool(ok)}


def holdout_check(sensors, held):
    """An approach is held out iff all its member detectors are (events.json heldOutSensors; None: no file yet)."""
    label = "Vjezdy Invipo zadržené jen zčásti (členské detektory částečně v heldOutSensors)"
    if held is None:
        return check("holdout_whole_approaches", label + "; events.json zatím není", None, 0, True)
    held = set(held)
    partial = [s["id"] for s in sensors if "members" in s and 0 < len(held & set(s["members"])) < len(s["members"])]
    return check("holdout_whole_approaches", label + (f": {', '.join(partial)}" if partial else ""), len(partial),
                 0, not partial)


def checks(sensors, controllers, invipo, held):
    resolved = sum(s["status"] == "matched" or (s["status"] == "rejected" and bool(s["reason"])) for s in sensors)
    headed = [s["snap"]["headingErrorDeg"] for s in sensors
              if s["status"] == "matched" and s["snap"]["headingErrorDeg"] is not None]
    unheaded = sum(s["status"] == "matched" and s["snap"]["headingErrorDeg"] is None for s in sensors)
    near = sum(c["status"] == "matched" for c in controllers)
    explained = sum(c["status"] == "matched" or bool(c["reason"]) for c in controllers)
    clash = conflicts(sensors)
    share = round(100 * resolved / len(sensors), 1) if sensors else 0.0
    return [
        check("sensors_resolved", "Senzory přiřazené k hranám nebo zamítnuté s důvodem (%)", share, 100,
              share == 100),
        check("heading_error", f"Největší odchylka směru přiřazeného senzoru od hrany (°; {len(headed)} senzorů, "
              f"EnCLOD směr neuvádí: {unheaded})", round(max(headed, default=0), 1), f"< {MAX_HEADING}",
              all(h < MAX_HEADING for h in headed)),
        check("controllers_tls", f"Řadiče do 30 m od křižovatky se SSZ v síti (výjimky s důvodem: "
              f"{explained - near}/{len(controllers) - near})", f"{near}/{len(controllers)}",
              f"{len(controllers)}/{len(controllers)} nebo důvod", explained == len(controllers)),
        check("unique_edges", "Orientované hrany sdílené dvěma senzory téhož zdroje", len(clash), 0, not clash),
        check("invipo_archive_complete", "Archiv detektorů Invipo stažen celý (jinak je pokrytí Invipo předběžné; "
              "týdenní dávky)", f"{invipo['chunks']}/{invipo['of']}", f"{invipo['of']}/{invipo['of']}",
              invipo["complete"]),
        holdout_check(sensors, held),
    ]


def main():
    manifest = json.loads(MANIFEST.read_text())
    main_edges = {f["properties"]["id"] for f in json.loads(NETWORK.read_text())["features"]
                  if f["properties"]["in_main_component"]}
    net = Net.load(NET)
    con = duckdb.connect()
    con.execute("SET TimeZone = 'UTC'")  # ::DATE of a TIMESTAMPTZ is then the UTC date
    coverage, invipo = invipo_state(con, manifest)
    controllers, inv, detail = invipo_sensors(net, coverage)
    sensors = enclod_sensors(con, net) + inv + telraam_sensors(con, net) + rsd_sensors(con, net)
    off_network(sensors, net.linked(main_edges))
    resolve_conflicts(sensors)
    held = json.loads(EVENTS.read_text())["heldOutSensors"] if EVENTS.exists() else None
    result = {"archive": archive_rows(manifest, invipo), "checks": checks(sensors, controllers, invipo, held),
              "sensors": sensors, "controllers": controllers}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n")
    WORK.mkdir(parents=True, exist_ok=True)
    (WORK / "invipo-detectors.json").write_text(json.dumps(detail, ensure_ascii=False, indent=1) + "\n")

    by = defaultdict(lambda: [0, 0])
    for s in sensors:
        by[s["source"]][s["status"] == "rejected"] += 1
    for src, (ok, bad) in sorted(by.items()):
        print(f"{src:8s} {ok:4d} matched {bad:4d} rejected")
    print(f"controllers {sum(c['status'] == 'matched' for c in controllers)}/{len(controllers)} within 30 m of a TLS")
    for c in result["checks"]:
        print(f"{'PASS' if c['pass'] else 'FAIL'} {c['id']}: {c['value']} (target {c['target']})")
    print(f"-> {OUT}")
    if not all(c["pass"] for c in result["checks"] if c["id"] not in INFORMATIONAL):
        sys.exit(1)


if __name__ == "__main__":
    main()
