"""Shared pieces: polite cached HTTP, Europe/Prague day bounds, Parquet tables with a canonical hash."""
import gzip
import hashlib
import http.client
import json
import os
import sys
import time
from datetime import UTC, datetime, time as dtime, timedelta
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

import duckdb

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw" / "archive"
WORK = ROOT / "data" / "work" / "archive"
TZ = ZoneInfo("Europe/Prague")
USER_AGENT = "closure-simulator/0.1 (Olomouc hackathon research)"
LOG = "_requests.jsonl"


class Client:
    """Every response is stored under raw/<feed>/... before it is used, so a rerun only fetches what is missing.

    Paths ending in .gz are stored gzip-compressed (mtime 0, so the bytes are reproducible), others as received.
    A response is cached only after `check` accepts it. Offline, a cache miss is an error.
    """

    def __init__(self, raw=RAW, offline=False, min_interval=0.5, tries=7):
        self.raw, self.offline, self.min_interval, self.tries = Path(raw), offline, min_interval, tries
        self.last = 0.0
        self.fetched = 0

    def get(self, rel, url, body=None, check=None):
        path = self.raw / rel
        if path.exists():
            data = path.read_bytes()
            return gzip.decompress(data) if path.suffix == ".gz" else data
        if self.offline:
            raise FileNotFoundError(f"not in the raw cache (offline run): {path}")
        data = self._request(url, body)
        if check:
            check(data)
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + ".part")
        tmp.write_bytes(gzip.compress(data, mtime=0) if path.suffix == ".gz" else data)
        entry = {"path": rel, "url": url, "body": body, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                 "retrieved_at": datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")}
        with open(self.raw / rel.split("/")[0] / LOG, "a") as f:
            f.write(json.dumps(entry, ensure_ascii=False) + "\n")
        os.replace(tmp, path)
        self.fetched += 1
        return data

    def get_json(self, rel, url, body=None, check=None):
        def parse_and_check(data):
            value = json.loads(data)
            if isinstance(value, dict) and "error" in value:  # ArcGIS reports errors with HTTP 200
                raise ValueError(f"{url}: {value['error']}")
            if check:
                check(value)
        return json.loads(self.get(rel, url, body, parse_and_check))

    def _request(self, url, body):
        headers = {"User-Agent": USER_AGENT}
        data = None
        if body is not None:
            data, headers["Content-Type"] = json.dumps(body).encode(), "application/json"
        for attempt in range(self.tries):
            time.sleep(max(0.0, self.last + self.min_interval - time.monotonic()))
            self.last = time.monotonic()
            try:
                with urlopen(Request(url, data=data, headers=headers), timeout=300) as r:
                    return r.read()
            except HTTPError as e:
                if e.code != 429 and e.code < 500:
                    raise RuntimeError(f"HTTP {e.code} for {url} {body or ''}: {e.read()[:300]!r}") from e
                retry_after = e.headers.get("Retry-After", "")
                wait = int(retry_after) if retry_after.isdigit() else 2 ** attempt
                error = f"HTTP {e.code}"
            except (OSError, http.client.HTTPException) as e:  # connection errors, timeouts, truncated bodies
                wait, error = 2 ** attempt, repr(e)
            if attempt == self.tries - 1:
                raise RuntimeError(f"giving up after {self.tries} tries ({error}): {url} {body or ''}")
            print(f"  {error}, retrying in {wait} s: {url}", file=sys.stderr)
            time.sleep(wait)


def requests_summary(raw, feed):
    """Requests behind the cached responses of one feed (retries and cache hits are not counted)."""
    log = Path(raw) / feed / LOG
    entries = {}
    if log.exists():
        for line in log.read_text().splitlines():
            e = json.loads(line)
            if (Path(raw) / e["path"]).exists():
                entries[e["path"]] = e  # a path logged twice (interrupted write) counts once
    stamps = sorted(e["retrieved_at"] for e in entries.values())
    files = [p for p in (Path(raw) / feed).rglob("*") if p.is_file() and p.name != LOG and p.suffix != ".part"]
    return {"requests": len(entries), "retrieved_at": {"first": stamps[0] if stamps else None,
                                                       "last": stamps[-1] if stamps else None},
            "raw": {"dir": shown(Path(raw) / feed), "files": len(files),
                    "bytes": sum(p.stat().st_size for p in files)}}


def shown(path):
    """Paths in the manifest are relative to closure-simulator/."""
    return str(path.relative_to(ROOT)) if path.is_relative_to(ROOT) else str(path)


def prague_day_utc(d):
    """[start, end) of a Europe/Prague calendar day as UTC instants (23, 24 or 25 hours)."""
    start = datetime.combine(d, dtime(), TZ).astimezone(UTC)
    end = datetime.combine(d + timedelta(days=1), dtime(), TZ).astimezone(UTC)
    return start, end


def iso_ms(t):
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%S.") + f"{t.microsecond // 1000:03d}Z"


def days(first, last):
    d = first
    while d <= last:
        yield d
        d += timedelta(days=1)


def sql_str(s):
    return "'" + str(s).replace("'", "''") + "'"


def sql_list(paths):
    return "[" + ", ".join(sql_str(p) for p in paths) + "]"


def connect():
    con = duckdb.connect()
    con.execute("SET TimeZone = 'UTC'")  # the canonical text form of TIMESTAMPTZ is then UTC
    return con


def canonical_sha256(con, table):
    """SHA-256 of a typed, order-independent text form: a header line with column names and types, then one JSON
    array per row (UTC ISO timestamps, JSON-escaped strings, null for NULL), lines sorted bytewise."""
    cols = con.execute(f"DESCRIBE {table}").fetchall()
    parts = []
    for name, typ, *_ in cols:
        q = f'"{name}"'
        if typ == "TIMESTAMP WITH TIME ZONE":
            expr = f"'\"' || strftime({q}, '%Y-%m-%dT%H:%M:%S.%fZ') || '\"'"
        elif typ in ("VARCHAR", "DATE"):
            expr = f"to_json({q}::VARCHAR)::VARCHAR"
        else:
            expr = f"{q}::VARCHAR"
        parts.append(f"coalesce({expr}, 'null')")
    h = hashlib.sha256(json.dumps([[n, t] for n, t, *_ in cols]).encode() + b"\n")
    cur = con.execute(f"SELECT '[' || concat_ws(',', {', '.join(parts)}) || ']' AS line FROM {table} ORDER BY line")
    while batch := cur.fetchmany(100_000):
        h.update("".join(line + "\n" for (line,) in batch).encode())
    return h.hexdigest()


def write_table(con, work, name, select_sql, time_column=None):
    """Materialise `select_sql` as table `name`, write work/<name>.parquet and return its manifest entry."""
    con.execute(f"CREATE OR REPLACE TABLE {name} AS {select_sql}")
    Path(work).mkdir(parents=True, exist_ok=True)
    path = Path(work) / f"{name}.parquet"
    con.execute(f"COPY (SELECT * FROM {name} ORDER BY ALL) TO {sql_str(path)} (FORMAT parquet, COMPRESSION zstd)")
    entry = {"name": name, "path": shown(path),
             "rows": con.execute(f"SELECT count(*) FROM {name}").fetchone()[0], "time_column": time_column,
             "min_utc": None, "max_utc": None}
    if time_column:
        lo, hi = con.execute(f"SELECT strftime(min({time_column}), '%Y-%m-%dT%H:%M:%SZ'), "
                             f"strftime(max({time_column}), '%Y-%m-%dT%H:%M:%SZ') FROM {name}").fetchone()
        entry["min_utc"], entry["max_utc"] = lo, hi
    entry["sha256"] = canonical_sha256(con, name)
    return entry


def rows_table(con, name, columns, rows):
    """Temp table `name` with typed `columns` [(name, DuckDB type)] filled from Python tuples."""
    con.execute(f"CREATE OR REPLACE TEMP TABLE {name} ({', '.join(f'{c} {t}' for c, t in columns)})")
    if rows:
        con.executemany(f"INSERT INTO {name} VALUES ({', '.join('?' for _ in columns)})", rows)


ESRI_TYPES = {"esriFieldTypeOID": "BIGINT", "esriFieldTypeSmallInteger": "INTEGER",
              "esriFieldTypeInteger": "BIGINT", "esriFieldTypeDouble": "DOUBLE", "esriFieldTypeSingle": "DOUBLE",
              "esriFieldTypeString": "VARCHAR", "esriFieldTypeDate": "BIGINT"}


def arcgis_attributes(fields):
    """DuckDB STRUCT type for ArcGIS `attributes` from the layer's field list (dates stay epoch milliseconds)."""
    cols = [f'"{f["name"]}" {ESRI_TYPES[f["type"]]}' for f in fields if f["type"] != "esriFieldTypeGeometry"]
    return f"STRUCT({', '.join(cols)})"
