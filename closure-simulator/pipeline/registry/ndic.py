"""NDIC closure and roadworks records inside Olomouc, from the archived Invipo traffic-events table (workstream A).

Each record gets the first rule that excludes it, in this order: not Closure/Roadworks; point outside the municipal
boundary; valid_to before valid_from; incident wording; shorter than MIN_HOURS; exact duplicate of a smaller id.
"""
from zoneinfo import ZoneInfo

from network.audit import inside

TZ = ZoneInfo("Europe/Prague")
TYPES = ("Closure", "Roadworks")
MIN_HOURS = 23  # a whole local day (00:00-23:59) passes; same-day work windows (07:00-16:00) do not
# NDIC files crashes, breakdowns and oversize transports as Roadworks too
INCIDENT = r"nehod|havarovan|porouchan|s poruchou|pro poruchu|defekt|požár|vozidlo v protisměru|nadměrn"
DUPLICATE_KEY = "description, valid_from, valid_to, lon, lat"  # everything but id, type and update time
STAGES = ("type", "outside", "inconsistent", "incident", "short", "duplicate")
RULE = (f"NDIC records of type {' or '.join(TYPES)} whose point lies inside the Olomouc municipal boundary (OSM "
        f"relation 437057), with valid_to not before valid_from, without incident wording (/{INCIDENT}/i) and at "
        f"least {MIN_HOURS} h long. Exact duplicates (same {DUPLICATE_KEY}, any of the two types) keep the smallest "
        "id. Dates are Europe/Prague calendar dates of valid_from and valid_to.")


def load(con, parquet):
    con.execute(f"""CREATE OR REPLACE TABLE ndic AS
                    SELECT id, type, description, valid_from, valid_to, lon, lat FROM read_parquet('{parquet}')""")
    n, ids = con.execute("SELECT count(*), count(DISTINCT id) FROM ndic").fetchone()
    if n != ids or not n:
        raise ValueError(f"{parquet}: {n} records, {ids} distinct ids")


def flag_duplicates(con):
    """Adds ndic.duplicate_of: the smallest id with the same content among Closure/Roadworks records."""
    con.execute(f"""CREATE OR REPLACE TABLE ndic AS
        SELECT n.*, CASE WHEN d.first_id <> n.id THEN d.first_id END AS duplicate_of
        FROM ndic n LEFT JOIN (
            SELECT id, first_value(id) OVER (PARTITION BY {DUPLICATE_KEY} ORDER BY id) AS first_id
            FROM ndic WHERE type IN {TYPES}) d USING (id)""")


def select(con, city):
    """Table `staged` (ndic + excluded_by) and the count of records each stage removes."""
    flag_duplicates(con)
    points = con.execute(f"SELECT DISTINCT lon, lat FROM ndic WHERE type IN {TYPES} AND lon IS NOT NULL").fetchall()
    con.execute("CREATE OR REPLACE TEMP TABLE city (lon DOUBLE, lat DOUBLE)")
    inner = [p for p in points if inside(p, city)]
    if inner:
        con.executemany("INSERT INTO city VALUES (?, ?)", inner)
    con.execute(f"""CREATE OR REPLACE TABLE staged AS
        SELECT n.*, CASE
            WHEN n.type NOT IN {TYPES} THEN 'type'
            WHEN c.lon IS NULL THEN 'outside'
            WHEN n.valid_to < n.valid_from THEN 'inconsistent'
            WHEN regexp_matches(coalesce(n.description, ''), '{INCIDENT}', 'i') THEN 'incident'
            WHEN epoch(n.valid_to) - epoch(n.valid_from) < {MIN_HOURS * 3600} THEN 'short'
            WHEN n.duplicate_of IS NOT NULL THEN 'duplicate'
        END AS excluded_by
        FROM ndic n LEFT JOIN city c ON c.lon = n.lon AND c.lat = n.lat""")
    by_stage = dict(con.execute("SELECT excluded_by, count(*) FROM staged GROUP BY ALL").fetchall())
    return {"records": sum(by_stage.values()), "excluded": {s: by_stage.get(s, 0) for s in STAGES},
            "selected": by_stage.get(None, 0)}


def local(t):
    return t.astimezone(TZ).strftime("%Y-%m-%dT%H:%M")


def record(row):
    id_, type_, start, end, lon, lat, duplicate_of, excluded_by = row
    return {"id": id_, "type": type_, "from": local(start), "to": local(end), "lon": lon, "lat": lat,
            "excludedBy": excluded_by, "duplicateOf": duplicate_of}


def records(con, ids):
    """The listed records, in the given order. Unknown ids and ids that duplicate a smaller id fail."""
    rows = {r[0]: record(r) for r in con.execute(
        "SELECT id, type, valid_from, valid_to, lon, lat, duplicate_of, excluded_by FROM staged WHERE id IN "
        "(SELECT unnest(?::VARCHAR[]))", [list(ids)]).fetchall()}
    unknown = [i for i in ids if i not in rows]
    if unknown:
        raise ValueError(f"NDIC ids not in the archived events table: {', '.join(unknown)}")
    dup = [f"{i} (duplicate of {rows[i]['duplicateOf']})" for i in ids if rows[i]["duplicateOf"]]
    if dup:
        raise ValueError(f"list the first record of a duplicate group instead of: {', '.join(dup)}")
    return [rows[i] for i in ids]


def candidates(con):
    """Selected records as dicts with local start/end datetimes."""
    rows = con.execute("SELECT id, valid_from, valid_to, lon, lat FROM staged WHERE excluded_by IS NULL ORDER BY id")
    return [{"id": i, "from": a.astimezone(TZ), "to": b.astimezone(TZ), "lon": x, "lat": y}
            for i, a, b, x, y in rows.fetchall()]
