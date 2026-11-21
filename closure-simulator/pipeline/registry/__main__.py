"""Closure registry and frozen holdouts (milestone 3, workstream D).

pipeline/inputs/events-registry.json  curated events: id, title, role, streets, ndic, sources, note (optional radiusM
                                      with radiusReason); every other field is recomputed here from the archive
pipeline/inputs/holdout.lock.json     sha256 of the canonical registry (public events, heldOutSensors, rules)
public/data/events.json               the screen's copy (PLAN.md format)

Dates and positions come only from the listed NDIC records; sensors only from archived positions and feed coverage.
A changed hash fails and writes nothing unless --refreeze, which records the previous hash under "supersedes".
Usage (from closure-simulator/): uv run --directory pipeline python -m registry [--refreeze]
"""
import argparse
import json
import sys
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import duckdb

from network.audit import rings

from . import lock, ndic, sensors

ROOT = Path(__file__).resolve().parents[2]
INPUTS = ROOT / "pipeline" / "inputs"
ARCHIVE = ROOT / "data" / "work" / "archive"
ROLES = ("development", "heldout", "sealed", "prospective", "confounder", "null-check", "excluded")
CURATED = ("id", "title", "role", "streets", "ndic", "sources", "note", "radiusM", "radiusReason")
GENERATED = ("from", "to", "lon", "lat", "sensors", "records", "nearby")
PUBLIC = ("id", "title", "from", "to", "role", "lon", "lat", "streets", "ndic", "sources", "sensors", "note")
RADIUS_M = 1000
CORRIDOR_M = 1000
BUSY_M, BUSY_DAYS = 1000, 30
RULES = {
    "selection": ndic.RULE,
    "dates": "from/to = Europe/Prague dates of the earliest valid_from and the latest valid_to of the event's listed "
             "NDIC records. Never taken from sensor data.",
    "position": "lon/lat = mean of the distinct points of the listed NDIC records (6 decimals).",
    "sensors": f"Sensors within radiusM (default {RADIUS_M} m, overrides carry radiusReason) of any listed record "
               "point whose archived coverage overlaps from-to. Positions: EnCLOD profile point; Telraam segment "
               "vertex mean; Invipo controller position for each vehicle detector (layout name DV* or DS*; layouts are "
               "not georeferenced; disabled controllers skipped). Coverage: EnCLOD first to last row (feed frozen "
               "since May 2026); Telraam from its first data and Invipo from 2026-04-01, both live and open-ended. "
               "ŘSD census sections are annual averages and never attached. Ids: enclod:<PROFIL_ID>, "
               "telraam:<segment_id>, invipo:<item id>:<detectorId>. A held-out sensor is never attached to a "
               "development event.",
    "heldOut": "heldOutSensors = the sensors of every heldout event plus every vehicle detector of the holdout "
               "corridor.",
    "corridor": "Eligible: active Invipo controllers with vehicle detectors and records on each of the 7 days of the "
                "first archived week (interval starts only; no counts read). Seed: the eligible controller farthest "
                "from its nearest record point of any development or heldout event (ties: smallest id). Corridor: "
                f"the seed and every eligible controller within {CORRIDOR_M} m of it. Not eligible: a controller "
                f"within {BUSY_M} m of a record point of any registry event (role other than excluded) that is active "
                f"on more than {BUSY_DAYS} days of the archived Invipo window {sensors.INVIPO_FIRST}…"
                f"{sensors.INVIPO_LAST} (days = union of its records' Europe/Prague validity dates). Fixed by this "
                "rule, not by data quality.",
    "sealed": "Events with role sealed or prospective carry sensor ids only. No sensor values or statistics are read "
              "or stored for them.",
    "roles": {
        "development": "behaviour parameters may be tuned on it",
        "heldout": "scored once by a frozen model; its sensors stay out of every fit",
        "sealed": "not opened until the forecast is frozen",
        "prospective": "ongoing or future; the forecast is frozen before the data exist",
        "confounder": "other works disturbing a baseline or an event window",
        "null-check": "expected effect below the minimum detectable change",
        "excluded": "not scored (no usable sensor window or a different regime)",
    },
    "hash": "sha256 of UTF-8 JSON {events: public fields, heldOutSensors, rules} with sorted keys and no whitespace.",
}


@dataclass(frozen=True)
class Paths:
    registry: Path = INPUTS / "events-registry.json"
    lock: Path = INPUTS / "holdout.lock.json"
    out: Path = ROOT / "public" / "data" / "events.json"
    events: Path = ARCHIVE / "events.parquet"
    enclod_profiles: Path = ARCHIVE / "enclod_profiles.parquet"
    enclod_counts: Path = ARCHIVE / "enclod_counts.parquet"
    telraam_segments: Path = ARCHIVE / "telraam_segments.parquet"
    invipo: Path = ROOT / "data" / "raw" / "archive" / "invipo"
    boundary: Path = INPUTS / "osm" / "olomouc-boundary.json"


def shown(path):
    return str(path.relative_to(ROOT)) if path.is_relative_to(ROOT) else str(path)


def curate(e):
    """The hand-curated fields of one registry entry, validated."""
    extra = set(e) - set(CURATED) - set(GENERATED)
    missing = [k for k in CURATED[:7] if k not in e]
    if extra or missing:
        raise ValueError(f"event {e.get('id')}: unknown fields {sorted(extra)}, missing {missing}")
    if e["role"] not in ROLES:
        raise ValueError(f"event {e['id']}: role {e['role']!r} not in {ROLES}")
    if not e["title"] or not e["ndic"] or not all(isinstance(e[k], list) for k in ("streets", "ndic", "sources")):
        raise ValueError(f"event {e['id']}: needs a title and lists streets, ndic (non-empty) and sources")
    if ("radiusM" in e) != ("radiusReason" in e) or ("radiusM" in e and not e["radiusM"] > 0):
        raise ValueError(f"event {e['id']}: radiusM needs a positive value and a radiusReason")
    return {k: e[k] for k in CURATED if k in e}


def overlaps(coverage, first, last):
    return coverage is not None and coverage[0] <= last and (coverage[1] is None or coverage[1] >= first)


def near(points, lon, lat, radius):
    return min(sensors.metres(p, (lon, lat)) for p in points) <= radius


def active_days(e, first, last):
    """Days in first..last covered by any listed record of the event."""
    days = set()
    for r in e["records"]:
        a, b = max(date.fromisoformat(r["from"][:10]), first), min(date.fromisoformat(r["to"][:10]), last)
        days |= {a + timedelta(days=d) for d in range((b - a).days + 1)}
    return len(days)


def build(paths=Paths()):
    """Recompute the registry from the archive: (registry document without lock, public events, heldOutSensors)."""
    curated = [curate(e) for e in json.loads(paths.registry.read_text())["events"]]
    ids = [e["id"] for e in curated]
    if len(set(ids)) != len(ids):
        raise ValueError(f"duplicate event ids in {paths.registry.name}")
    con = duckdb.connect()
    con.execute("SET TimeZone = 'UTC'")
    ndic.load(con, paths.events)
    selection = ndic.select(con, rings(paths.boundary))

    events = []
    for c in curated:
        recs = ndic.records(con, c["ndic"])
        points = sorted({(r["lon"], r["lat"]) for r in recs})
        events.append({**c, "from": min(r["from"] for r in recs)[:10], "to": max(r["to"] for r in recs)[:10],
                       "lon": round(sum(p[0] for p in points) / len(points), 6),
                       "lat": round(sum(p[1] for p in points) / len(points), 6),
                       "records": recs, "points": points})

    ctrls = sensors.controllers(paths.invipo)
    catalogue = sensors.catalogue(con, paths, ctrls)

    def attached(e):
        first, last = date.fromisoformat(e["from"]), date.fromisoformat(e["to"])
        radius = e.get("radiusM", RADIUS_M)
        return sorted(s["id"] for s in catalogue
                      if overlaps(s["coverage"], first, last) and near(e["points"], s["lon"], s["lat"], radius))

    held = {s for e in events if e["role"] == "heldout" for s in attached(e)}
    anchors = [p for e in events if e["role"] in ("development", "heldout") for p in e["points"]]
    busy = {e["id"]: e["points"] for e in events
            if e["role"] != "excluded" and active_days(e, sensors.INVIPO_FIRST, sensors.INVIPO_LAST) > BUSY_DAYS}
    corridor = sensors.corridor(ctrls, anchors, paths.invipo, CORRIDOR_M, busy, BUSY_M)
    held = sorted(held | set(corridor["sensors"]))
    listed = {i for e in events for i in e["ndic"]}
    candidates = ndic.candidates(con)
    for e in events:
        e["sensors"] = [s for s in attached(e) if e["role"] != "development" or s not in held]
        first, last = date.fromisoformat(e["from"]), date.fromisoformat(e["to"])
        e["nearby"] = [c["id"] for c in candidates
                       if c["id"] not in listed and c["from"].date() <= last and c["to"].date() >= first
                       and near(e["points"], c["lon"], c["lat"], e.get("radiusM", RADIUS_M))]

    registry = {
        "about": "Closure registry for Olomouc. Hand-curated: id, title, role, streets, ndic, sources, note, radiusM "
                 "with radiusReason. Recomputed by `python -m registry` from the archived NDIC events and sensor "
                 "metadata: from, to, lon, lat, sensors, records (the listed NDIC records; excludedBy = the "
                 "selection rule a curated record fails), nearby (other selected NDIC records within the radius "
                 "and dates), selection, corridor, heldOutSensors.",
        "lock": None,
        "rules": RULES,
        "selection": {**selection, "source": shown(paths.events)},
        "corridor": {k: v for k, v in corridor.items() if k != "sensors"},
        "heldOutSensors": held,
        "events": [{**{k: e[k] for k in ("id", "title", "role", "from", "to", "lon", "lat", "streets", "ndic",
                                          "sources")},
                    **{k: e[k] for k in ("radiusM", "radiusReason") if k in e},
                    **{k: e[k] for k in ("note", "sensors", "records", "nearby")}} for e in events],
    }
    return registry, [{k: e[k] for k in PUBLIC} for e in events], held


def write_json(path, doc):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")


def changed_events(out_path, events):
    """Ids whose public entry differs from the last written events.json."""
    if not out_path.exists():
        return ["no previous events.json"]
    before = {e["id"]: e for e in json.loads(out_path.read_text())["events"]}
    now = {e["id"]: e for e in events}
    return sorted(i for i in before.keys() | now.keys() if before.get(i) != now.get(i))


def run(paths=Paths(), refreeze=False, now=None):
    """Build, check the lock, then write registry, lock (only when it changes) and events.json."""
    registry, public, held = build(paths)
    sha = lock.digest({"events": public, "heldOutSensors": held, "rules": RULES})
    now = now or datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    try:
        lock_doc, changed = lock.freeze(paths.lock, sha, RULES, refreeze, now, shown(paths.registry))
    except lock.Refused as e:
        ids = changed_events(paths.out, public)
        raise lock.Refused(f"{e}. Changed events: {', '.join(ids) or 'none (heldOutSensors or rules changed)'}")
    registry["lock"] = {"sha256": lock_doc["sha256"], "frozenAt": lock_doc["frozenAt"], "file": shown(paths.lock)}
    out = {"lock": registry["lock"], "events": public, "heldOutSensors": held}
    write_json(paths.registry, registry)
    if changed:
        write_json(paths.lock, lock_doc)
    write_json(paths.out, out)
    return registry, lock_doc, out


def main(argv=None):
    ap = argparse.ArgumentParser(prog="python -m registry", description=__doc__.splitlines()[0])
    ap.add_argument("--refreeze", action="store_true", help="accept a changed registry and record the old hash")
    args = ap.parse_args(argv)
    try:
        registry, lock_doc, _ = run(refreeze=args.refreeze)
    except lock.Refused as e:
        print(f"refused: {e}", file=sys.stderr)
        return 1
    s = registry["selection"]
    print(f"NDIC: {s['records']} records, {s['selected']} selected; excluded {s['excluded']}", file=sys.stderr)
    for e in registry["events"]:
        print(f"  {e['id']:5} {e['role']:11} {e['from']}..{e['to']} {len(e['sensors']):3} sensors "
              f"{len(e['nearby']):3} nearby  {e['title']}", file=sys.stderr)
    c = registry["corridor"]
    print(f"corridor seed {c['seed']['name']} ({c['seed']['nearestAnchorM']} m from E1/E2), "
          f"{len(c['controllers'])} controllers; heldOutSensors {len(registry['heldOutSensors'])}", file=sys.stderr)
    print(f"lock {lock_doc['sha256'][:12]} frozen {lock_doc['frozenAt']}, supersedes {len(lock_doc['supersedes'])}",
          file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
