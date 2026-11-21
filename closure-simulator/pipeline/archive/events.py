"""NDIC traffic events via Invipo (closures, roadworks, accidents), every record the API serves.

Pages are sorted by _id (creation order), so records added during the run land on later pages instead of shifting
earlier ones. Exact duplicates (same content under different ids) are kept and marked with `duplicate_of`.
"""
from .common import sql_list, sql_str, write_table

FEED = "events"
URL = "https://data-ol.invipo.partners/api/datasets/v2/traffic-events/incidents"
PAGE = 2000
SOURCE = {
    "sources": [URL, "https://data-ol.invipo.partners/dataset/dopravni-udalosti"],
    "licence": "ODbL (https://data-ol.invipo.partners/podminky-pouzivani)",
    "attribution": "statutární město Olomouc (Invipo open data); events from NDIC (Národní dopravní informační centrum)",
}
FEATURES = ("STRUCT(geometry STRUCT(type VARCHAR, coordinates DOUBLE[]), properties STRUCT(id VARCHAR, "
            "itemId VARCHAR, type VARCHAR, title VARCHAR, description VARCHAR, \"from\" VARCHAR, \"to\" VARCHAR, "
            "isReadonly BOOLEAN, source VARCHAR, timestamp VARCHAR, important BOOLEAN))[]")
CONTENT = "type, title, description, valid_from, valid_to, lon, lat, source"  # everything but id and update time


def is_page(page):
    if not isinstance(page, dict) or not isinstance(page.get("data"), list) or "meta" not in page:
        raise ValueError("expected {meta, data} (expand=true)")
    for f in page["data"]:
        if f.get("geometry") and f["geometry"].get("type") != "Point":
            raise ValueError(f"non-point event geometry: {f['geometry'].get('type')}")


def archive(client, con, work):
    query = {"expand": True, "limit": PAGE, "sort": "_id"}
    first = client.get_json(f"{FEED}/page_0001.json.gz", URL, body={**query, "page": 1}, check=is_page)
    total, n_pages = first["meta"]["documents"]["total"], first["meta"]["page"]["total"]
    files = [client.raw / f"{FEED}/page_0001.json.gz"]
    for n in range(2, n_pages + 1):
        rel = f"{FEED}/page_{n:04d}.json.gz"
        client.get_json(rel, URL, body={**query, "page": n}, check=is_page)
        files.append(client.raw / rel)

    con.execute(f"""
        CREATE OR REPLACE TEMP TABLE events_raw AS
        SELECT f.properties.id, f.properties.type, f.properties.title, f.properties.description,
               f.properties."from"::TIMESTAMPTZ AS valid_from, f.properties."to"::TIMESTAMPTZ AS valid_to,
               f.geometry.coordinates[1] AS lon, f.geometry.coordinates[2] AS lat, f.properties.source,
               f.properties.timestamp::TIMESTAMPTZ AS updated, f.properties.important, f.properties.itemId AS item_id,
               f.properties.isReadonly AS is_readonly
        FROM (SELECT unnest(data) AS f FROM read_json({sql_list(files)}, format='auto',
                                                      columns={{data: {sql_str(FEATURES)}}}))""")
    served, ids = con.execute("SELECT count(*), count(DISTINCT id) FROM events_raw").fetchone()
    if served < total:
        raise ValueError(f"events: {served} records paged, page 1 reported {total}")
    # The same id on two pages is a paging artefact (a record changed during the run); keep its latest version.
    table = write_table(con, work, "events", f"""
        SELECT * EXCLUDE (first_id), CASE WHEN first_id <> id THEN first_id END AS duplicate_of
        FROM (SELECT *, first_value(id) OVER (PARTITION BY {CONTENT} ORDER BY id) AS first_id
              FROM (SELECT DISTINCT ON (id) * FROM events_raw ORDER BY id, updated DESC))""",
        time_column="valid_from")
    s = con.execute("""
        SELECT count(*) FILTER (WHERE duplicate_of IS NOT NULL), count(DISTINCT duplicate_of),
               count(*) FILTER (WHERE lon IS NULL), count(*) FILTER (WHERE valid_from IS NULL OR valid_to IS NULL),
               count(*) FILTER (WHERE valid_to < valid_from)
        FROM events""").fetchone()
    by_type = con.execute("""SELECT type, count(*) FILTER (WHERE duplicate_of IS NULL) FROM events
                             GROUP BY type ORDER BY type""").fetchall()
    notes = [
        f"{n_pages} pages of {PAGE} sorted by _id; page 1 reported {total} records, {served} served, {ids} distinct "
        f"ids ({served - ids} repeated across pages, latest version kept).",
        f"Exact duplicates (same {CONTENT}, different id): {s[0]} rows marked with duplicate_of (the smallest id of "
        f"{s[1]} groups), kept in the table. Unique records by type: "
        + ", ".join(f"{t} {n}" for t, n in by_type) + ".",
        f"No geometry: {s[2]}; missing valid_from or valid_to: {s[3]}; valid_to before valid_from: {s[4]}. "
        "Points only; detours exist only in the free-text description.",
        "updated = provider `timestamp` (last update); the API's from/to filters refer to it, not to validity.",
    ]
    return {**SOURCE, "tables": [table], "notes": notes}
