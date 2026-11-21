"""Pinned inputs: Overpass downloads -> pipeline/inputs/osm/, hashes and queries in inputs/network.lock.json, plus
the archived Invipo controller positions (workstream A) copied into the lock.

Every raw response is cached under data/work/net/overpass/ before it is pinned, so an interrupted run resumes without
asking Overpass again. A pinned file whose hash differs from the lock is refused, online or offline.
"""
import gzip
import hashlib
import json
import math
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

import duckdb
import truststore

from . import INPUTS, ROOT, WORK

UA = "closure-simulator/0.1 (Olomouc hackathon research)"
ENDPOINTS = ("https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter")
MIN_INTERVAL = 0.5  # s between requests (<= 2 per second)
TRIES = 5  # per endpoint; backoff 2, 4, 8, 16 s on 429, 5xx and network errors

RELATION = 437057  # statutární město Olomouc, admin_level 8, ref CZ0712500496
MARGIN_M = 2000
# Checked on the 2026-11-21 build: each of the 37 motorway..tertiary edges leaving the city reaches its first junction
# outside within the extract (median 226 m, 90th percentile 768 m, max 1,948 m on the D46 towards Prostějov).
MARGIN_REASON = ("The municipality's bounding box grown by 2 km on every side, so every point within 2 km of the "
                 "city is included. That is the smallest round margin that contains the first junction outside the "
                 "city on every motorway-to-tertiary road leaving it (farthest: 1.95 km on the D46), so external "
                 "gateways sit on real junctions and short detours through neighbouring villages stay possible.")
# service roads, tracks and parking aisles are left out; ways reached only through them show up in the audit
ROADS = "^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(unclassified|residential|living_street)$"
BOUNDARY = "olomouc-boundary.json"
EXTRACT = "olomouc-roads.osm.xml.gz"


def bbox(boundary_raw):
    """South, west, north, east of the municipality extended by MARGIN_M on every side."""
    b = next(e for e in json.loads(boundary_raw)["elements"] if e["type"] == "relation")["bounds"]
    dlat = MARGIN_M / 111_320
    dlon = dlat / math.cos(math.radians((b["minlat"] + b["maxlat"]) / 2))
    return f"{b['minlat'] - dlat:.5f},{b['minlon'] - dlon:.5f},{b['maxlat'] + dlat:.5f},{b['maxlon'] + dlon:.5f}"


BOUNDARY_QUERY = f"[out:json][timeout:120];\nrel({RELATION});\nout geom;"


def extract_query(boundary_raw):
    # a bbox, not `around` the boundary: one overpass-api.de backend silently answered `around` with zero ways
    box = bbox(boundary_raw)
    return f"""[out:xml][timeout:600];
(
  way[highway~"{ROADS}"]({box});
  way[railway=tram]({box});
)->.w;
rel(bw.w)[type=restriction]->.r;
(.w; .w >; .r; node(r.r););
out body;"""


OSM_DIR = INPUTS / "osm"
LOCK = INPUTS / "network.lock.json"
CACHE = WORK / "overpass"
CONTROLLERS = ROOT / "data" / "work" / "archive" / "invipo_controllers.parquet"  # workstream A, read-only

_last = [0.0]


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def post(query):
    body = urllib.parse.urlencode({"data": query}).encode()
    err = None
    for url in ENDPOINTS:
        for attempt in range(TRIES):
            time.sleep(max(0.0, _last[0] + MIN_INTERVAL - time.monotonic()))
            _last[0] = time.monotonic()
            try:
                req = urllib.request.Request(url, data=body, headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=900) as r:
                    return url, r.read()
            except urllib.error.HTTPError as e:
                if e.code != 429 and e.code < 500:
                    raise
                err = e
            except (urllib.error.URLError, TimeoutError) as e:
                err = e
            if attempt < TRIES - 1:
                print(f"overpass {url}: {err}; retrying in {2 ** (attempt + 1)} s")
                time.sleep(2 ** (attempt + 1))
        print(f"overpass {url}: giving up ({err})")
    raise RuntimeError(f"no Overpass endpoint answered: {err}")


def osm_base(name, raw):
    """The OSM data timestamp of a response; Overpass reports timeouts and memory errors in a remark with HTTP 200."""
    if name.endswith(".json"):
        d = json.loads(raw)
        if "remark" in d or not any(e["type"] == "relation" and e["id"] == RELATION for e in d["elements"]):
            raise RuntimeError(f"incomplete Overpass response for {name}: {d.get('remark')}")
        return d["osm3s"]["timestamp_osm_base"]
    root = ET.fromstring(raw)
    if root.find("remark") is not None or root.find("way") is None:
        raise RuntimeError(f"incomplete Overpass response for {name}: {root.findtext('remark')}")
    return root.find("meta").get("osm_base")


def download(name, query):
    """Raw response bytes and their provenance, from the cache when this query was answered before."""
    key = CACHE / sha256(query.encode())[:16]
    raw_file, meta_file = key.with_suffix(".raw"), key.with_suffix(".json")
    if raw_file.exists() and meta_file.exists():
        return raw_file.read_bytes(), json.loads(meta_file.read_text())
    endpoint, raw = post(query)
    meta = {"endpoint": endpoint, "retrieved": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "osmBase": osm_base(name, raw)}
    CACHE.mkdir(parents=True, exist_ok=True)
    raw_file.write_bytes(raw)
    meta_file.write_text(json.dumps(meta, indent=1) + "\n")
    return raw, meta


def pinned(offline, osm_dir=OSM_DIR, lock_path=LOCK):
    """Paths of the pinned boundary and extract; fetches and pins missing or re-queried ones unless offline."""
    lock = json.loads(lock_path.read_text()) if lock_path.exists() else {}
    files = lock.setdefault("files", {})

    def pin(name, query):
        path, entry = osm_dir / name, files.get(name)
        if path.exists() and entry and entry["query"] == query:
            if sha256(path.read_bytes()) != entry["sha256"]:
                raise RuntimeError(f"{path} does not match its pinned sha256 in {lock_path}")
            return path
        if offline:
            raise RuntimeError(f"{name} is not pinned for the current query; run once without --offline")
        truststore.inject_into_ssl()
        raw, meta = download(name, query)
        data = gzip.compress(raw, compresslevel=9, mtime=0) if name.endswith(".gz") else raw
        osm_dir.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        files[name] = {"sha256": sha256(data), "bytes": len(data), **meta, "query": query}
        write_lock(lock, lock_path)
        return path

    boundary = pin(BOUNDARY, BOUNDARY_QUERY)
    extract = pin(EXTRACT, extract_query(boundary.read_bytes()))
    area = {"relation": RELATION, "name": "Olomouc", "marginM": MARGIN_M, "bbox": bbox(boundary.read_bytes()),
            "marginReason": MARGIN_REASON, "licence": "© OpenStreetMap contributors, ODbL 1.0"}
    if lock.get("area") != area:  # documentation only; the pins above are unaffected
        lock["area"] = area
        write_lock(lock, lock_path)
    return boundary, extract, lock


def controllers(lock, lock_path=LOCK, source=CONTROLLERS):
    """Invipo signal controllers [{id, name, status, lon, lat}] pinned in the lock, refreshed from workstream A's
    archive whenever it is present, so the build stays offline-reproducible without it."""
    if source.exists():
        rows = duckdb.read_parquet(str(source)).select("id, name, operating_status, lon, lat").order("id").fetchall()
        entry = {"source": str(source.relative_to(ROOT)) if source.is_relative_to(ROOT) else str(source),
                 "items": [dict(zip(("id", "name", "status", "lon", "lat"), r)) for r in rows]}
        if not entry["items"]:
            raise RuntimeError(f"{source} lists no controllers")
        if lock.get("invipoControllers") != entry:
            print(f"pinning {len(rows)} Invipo controllers from {source}")
            lock["invipoControllers"] = entry
            write_lock(lock, lock_path)
    elif "invipoControllers" not in lock:
        raise RuntimeError(f"no Invipo controllers in {lock_path} and no archive at {source}; run python -m archive")
    return lock["invipoControllers"]["items"]


def write_lock(lock, lock_path):
    lock_path.write_text(json.dumps(lock, indent=2, ensure_ascii=False) + "\n")
