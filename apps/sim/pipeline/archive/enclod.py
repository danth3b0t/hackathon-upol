"""EnCLOD regional ArcGIS layers: the full counts table (all profiles, dates and fields) and the profile points."""
import hashlib
from urllib.parse import urlencode

from replay import COUNTS_URL, EXTRACT_UTC, PINNED_ROWS_SHA256, PROFILES_URL, SITES

from .common import arcgis_attributes, sql_list, sql_str, write_table

FEED = "enclod"
PAGE = 2000  # the layers' maxRecordCount
SOURCE = {
    "sources": [COUNTS_URL, PROFILES_URL,
                "https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F"
                "60609460%2Fb8e4b0f61b20d6d120a55e77e604630a"],
    "licence": "NKOD record: no copyright, no database right, no personal data",
    "attribution": "Olomoucký kraj (EnCLOD dopravní profily)",
}


def query(base, **params):
    return f"{base}/query?{urlencode(params)}"


def has_features(page):
    if not isinstance(page.get("features"), list):
        raise ValueError("ArcGIS response without a features list")


def archive(client, con, work):
    counts_layer = client.get_json(f"{FEED}/counts_layer.json.gz", f"{COUNTS_URL}?f=json")
    profiles_layer = client.get_json(f"{FEED}/profiles_layer.json.gz", f"{PROFILES_URL}?f=json")
    expected = client.get_json(f"{FEED}/counts_count.json.gz",
                               query(COUNTS_URL, where="1=1", returnCountOnly="true", f="json"))["count"]
    pages, offset = [], 0
    while True:
        rel = f"{FEED}/counts/offset_{offset:07d}.json.gz"
        page = client.get_json(rel, query(COUNTS_URL, where="1=1", outFields="*", orderByFields="OBJECTID",
                                          resultOffset=offset, resultRecordCount=PAGE, returnGeometry="false",
                                          f="json"), check=has_features)
        pages.append(client.raw / rel)
        offset += len(page["features"])
        if not page["features"] or not page.get("exceededTransferLimit"):
            break
    if offset != expected:
        raise ValueError(f"EnCLOD counts: paged {offset} rows, the layer reports {expected}")
    profiles_rel = f"{FEED}/profiles.json.gz"
    client.get_json(profiles_rel, query(PROFILES_URL, where="1=1", outFields="*", returnGeometry="true",
                                        outSR=4326, f="json"), check=has_features)

    counts_type = f"STRUCT(attributes {arcgis_attributes(counts_layer['fields'])})[]"
    con.execute(f"""
        CREATE OR REPLACE TEMP TABLE enclod_raw AS
        SELECT unnest(f.attributes) FROM (
            SELECT unnest(features) AS f FROM read_json({sql_list(pages)}, format='auto',
                                                        columns={{features: {sql_str(counts_type)}}}))""")
    # A label without an explicit offset would silently be read in the session time zone.
    bad = con.execute(r"""SELECT "TIMESTAMP" FROM enclod_raw WHERE "TIMESTAMP" IS NULL
                          OR NOT regexp_matches("TIMESTAMP", '(Z|[+-]\d\d:\d\d)$') LIMIT 3""").fetchall()
    if bad:
        raise ValueError(f"EnCLOD timestamps without an explicit UTC offset: {bad}")
    counts = write_table(con, work, "enclod_counts", """
        SELECT * EXCLUDE ("CAS"), epoch_ms("CAS")::TIMESTAMPTZ AS "CAS", "TIMESTAMP"::TIMESTAMPTZ AS ts
        FROM enclod_raw""", time_column="ts")
    profiles_type = (f"STRUCT(attributes {arcgis_attributes(profiles_layer['fields'])}, "
                     "geometry STRUCT(x DOUBLE, y DOUBLE))[]")
    profiles = write_table(con, work, "enclod_profiles", f"""
        SELECT unnest(f.attributes), f.geometry.x AS geom_lon, f.geometry.y AS geom_lat FROM (
            SELECT unnest(features) AS f FROM read_json({sql_list([client.raw / profiles_rel])}, format='auto',
                                                        columns={{features: {sql_str(profiles_type)}}}))""")

    s = con.execute("""
        SELECT count(DISTINCT "PROFIL_ID"),
               count(*) FILTER (WHERE "CAS" IS DISTINCT FROM ts),
               count(*) FILTER (WHERE epoch(ts)::BIGINT % 900 <> 0),
               count(*) FILTER (WHERE "INTENZITA" = 0),
               count(*) FILTER (WHERE "INTENZITA" IS NULL),
               count(*) - count(DISTINCT ("PROFIL_ID", ts)),
               count(*) - count(DISTINCT "OBJECTID")
        FROM enclod_counts""").fetchone()
    no_rows = [r[0] for r in con.execute("""SELECT "NAZEV" FROM enclod_profiles WHERE "ID" NOT IN
                                            (SELECT DISTINCT "PROFIL_ID" FROM enclod_counts) ORDER BY 1""").fetchall()]
    grid = con.execute("""
        SELECT sum((epoch(last) - epoch(first)) / 900 + 1)::BIGINT FROM (
            SELECT min(ts) AS first, max(ts) AS last FROM enclod_counts GROUP BY "PROFIL_ID")""").fetchone()[0]
    # Same line format and filter as the milestone-1 extract pinned in replay.py.
    m1 = con.execute(f"""
        SELECT "PROFIL_ID" || '|' || "TIMESTAMP" || '|' || coalesce("INTENZITA"::VARCHAR, 'null') AS l
        FROM enclod_counts WHERE "PROFIL_ID" IN ({', '.join(sql_str(x['id']) for x in SITES)})
          AND "TIMESTAMP" >= {sql_str(EXTRACT_UTC[0][:10])} AND "TIMESTAMP" < {sql_str(EXTRACT_UTC[1][:10])}
        ORDER BY l""").fetchall()
    m1_sha = hashlib.sha256("".join(l + "\n" for (l,) in m1).encode()).hexdigest()
    notes = [
        f"{len(pages)} pages of {PAGE} ordered by OBJECTID; row total equals the layer's returnCountOnly ({expected}).",
        f"{s[0]} profiles with rows; profiles without rows: {', '.join(no_rows) or 'none'}.",
        "Provider does not store zero quarters: an absent quarter is either zero traffic or an outage. "
        f"Rows = {counts['rows']} of {grid} quarters between each profile's first and last row "
        f"({counts['rows'] / grid:.1%}).",
        f"Explicit INTENZITA = 0 rows: {s[3]}; NULL INTENZITA: {s[4]}; duplicate (PROFIL_ID, ts): {s[5]}; "
        f"duplicate OBJECTID: {s[6]}; off the 15-min grid: {s[2]}.",
        f"ts parsed from TIMESTAMP (explicit +00:00, start of the quarter as in replay.py); CAS (epoch ms) differs "
        f"from ts in {s[1]} rows.",
        f"Milestone-1 subset (two 17. listopadu sites, Oct-Nov 2025, {len(m1)} rows) "
        + ("reproduces" if m1_sha == PINNED_ROWS_SHA256 else f"does NOT reproduce ({m1_sha})")
        + " replay.PINNED_ROWS_SHA256.",
        "VYJEZD is stored negative; class and speed columns do not add up to INTENZITA (research/01, finding 6).",
    ]
    return {**SOURCE, "tables": [counts, profiles], "notes": notes}
