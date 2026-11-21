"""Archived sensor positions and feed coverage, and the rule-fixed holdout corridor. Never reads counts."""
import gzip
import json
import math
import re
from datetime import datetime, timedelta

from archive.invipo import CHUNK_DAYS, FIRST as INVIPO_FIRST, LAST as INVIPO_LAST

from .ndic import TZ

VEHICLE_DETECTOR = re.compile(r"^D[VS]")  # DS* = cars at green-arrow signals; DT* tram, DP* pedestrian, DC*/DK* other


def metres(a, b):
    (x1, y1), (x2, y2) = a, b
    k = math.cos(math.radians((y1 + y2) / 2))
    return 6371008.8 * math.radians(math.hypot((x2 - x1) * k, y2 - y1))


def controllers(invipo_raw):
    """Active Invipo controllers with their vehicle detectors (layout element `no` = detectorId of the data)."""
    out = []
    for item in json.loads(gzip.decompress((invipo_raw / "items.json.gz").read_bytes())):
        if item.get("operatingStatus") != "Active":
            continue
        layout = json.loads(gzip.decompress((invipo_raw / "layout" / f"{item['id']}.json.gz").read_bytes()))
        detectors = sorted({e["no"] for lay in (layout if isinstance(layout, list) else [layout])
                            for e in lay.get("elements") or []
                            if e.get("type") == "Detector" and VEHICLE_DETECTOR.match(e.get("name") or "")})
        lon, lat = item["position"]["coordinates"]
        out.append({"id": item["id"], "name": item["name"], "lon": lon, "lat": lat, "detectors": detectors})
    return out


def catalogue(con, paths, ctrls):
    """[{id, source, lon, lat, controller, coverage: (first date, last date | None for a live feed) | None}]."""
    out = []
    for pid, lon, lat, first, last in con.execute(f"""
            SELECT p.ID, p.geom_lon, p.geom_lat, min(c.ts), max(c.ts)
            FROM read_parquet('{paths.enclod_profiles}') p
            LEFT JOIN (SELECT PROFIL_ID, ts FROM read_parquet('{paths.enclod_counts}')) c ON c.PROFIL_ID = p.ID
            GROUP BY ALL ORDER BY p.ID""").fetchall():
        coverage = (first.astimezone(TZ).date(), last.astimezone(TZ).date()) if first else None
        out.append({"id": f"enclod:{pid}", "source": "enclod", "lon": lon, "lat": lat, "controller": None,
                    "coverage": coverage})
    for seg, first, geometry in con.execute(f"""SELECT segment_id, first_data, geometry
                                                FROM read_parquet('{paths.telraam_segments}') ORDER BY 1""").fetchall():
        vertices = [p for line in json.loads(geometry)["coordinates"] for p in line]
        out.append({"id": f"telraam:{seg}", "source": "telraam", "lon": sum(p[0] for p in vertices) / len(vertices),
                    "lat": sum(p[1] for p in vertices) / len(vertices), "controller": None,
                    "coverage": (first.astimezone(TZ).date(), None)})
    for c in ctrls:
        out += [{"id": f"invipo:{c['id']}:{no}", "source": "invipo", "lon": c["lon"], "lat": c["lat"],
                 "controller": c["id"], "coverage": (INVIPO_FIRST, None)} for no in c["detectors"]]
    return out


def first_week_complete(invipo_raw, item_id):
    """Records on each local day of the first archived week. Reads interval starts only."""
    path = invipo_raw / "detector-data" / INVIPO_FIRST.isoformat() / f"{item_id}.json.gz"
    starts = {datetime.fromisoformat(r["intervalStart"]).astimezone(TZ).date()
              for r in json.loads(gzip.decompress(path.read_bytes()))}
    return starts >= {INVIPO_FIRST + timedelta(days=d) for d in range(CHUNK_DAYS)}


def corridor(ctrls, anchors, invipo_raw, radius_m, busy, busy_m):
    """Seed = eligible controller farthest from its nearest anchor point; members = eligible within radius_m.
    busy: {event id: points} of long-running events; a controller within busy_m of any of their points is not
    eligible."""
    blocked = {c["id"]: sorted(e for e, points in busy.items()
                               if min(metres((c["lon"], c["lat"]), p) for p in points) <= busy_m)
               for c in ctrls}
    eligible = [c for c in ctrls
                if c["detectors"] and not blocked[c["id"]] and first_week_complete(invipo_raw, c["id"])]
    if not eligible or not anchors:
        raise ValueError("holdout corridor: no eligible Invipo controller or no development/heldout event")
    far = {c["id"]: min(metres((c["lon"], c["lat"]), a) for a in anchors) for c in eligible}
    seed = min(eligible, key=lambda c: (-far[c["id"]], c["id"]))
    members = [c for c in eligible if metres((c["lon"], c["lat"]), (seed["lon"], seed["lat"])) <= radius_m]
    return {"seed": {"id": seed["id"], "name": seed["name"], "nearestAnchorM": round(far[seed["id"]])},
            "eligibleControllers": len(eligible),
            "controllers": [{"id": c["id"], "name": c["name"],
                             "fromSeedM": round(metres((c["lon"], c["lat"]), (seed["lon"], seed["lat"])))}
                            for c in sorted(members, key=lambda c: c["id"])],
            "blocked": [{"id": c["id"], "name": c["name"], "events": blocked[c["id"]]}
                        for c in sorted(ctrls, key=lambda c: c["id"]) if c["detectors"] and blocked[c["id"]]],
            "sensors": sorted(f"invipo:{c['id']}:{no}" for c in members for no in c["detectors"])}
