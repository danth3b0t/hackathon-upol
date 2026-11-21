"""Invipo traffic control (data-ol.invipo.partners): controller list, intersection layouts and 10-min detector data.

The documented multi-controller endpoint `reports/aggregated-loads` returned only empty `loads` (21 Nov 2026), so
the counts come from `reports/aggregated-detector-data`: one request per controller and 7 Europe/Prague days, all
records per response (no paging). 52 controllers x 34 chunks = 1,768 requests for 1 Apr - 20 Nov 2026.
"""
import sys
from datetime import date, datetime, timedelta

from .common import days, iso_ms, prague_day_utc, rows_table, sql_list, write_table

FEED = "invipo"
API = "https://data-ol.invipo.partners/api/datasets/v2/traffic-control"
FIRST, LAST = date(2026, 4, 1), date(2026, 11, 20)  # Europe/Prague days, inclusive
CHUNK_DAYS = 7
SOURCE = {
    "sources": [f"{API}/items", f"{API}/intersection-layout", f"{API}/reports/aggregated-detector-data",
                "https://data-ol.invipo.partners/dataset/agregovana-data-dopravnich-detektoru"],
    "licence": "ODbL (https://data-ol.invipo.partners/podminky-pouzivani)",
    "attribution": "statutární město Olomouc (Invipo open data, CROSS eDaptiva controllers)",
}
DETECTOR_COLUMNS = {"intervalStart": "VARCHAR", "intervalEnd": "VARCHAR", "controllerId": "VARCHAR", "id": "VARCHAR",
                    "detectorId": "BIGINT", "isProcessed": "BOOLEAN", "isValid": "BOOLEAN",
                    "originalVehiclesPerHour": "BIGINT", "vehiclesPerHour": "BIGINT", "itemId": "VARCHAR"}


def is_list(value):
    if not isinstance(value, list):
        raise ValueError(f"expected a JSON array, got {type(value).__name__}")


def records_within(item_id, start, end):
    def check(records):
        is_list(records)
        for r in records:
            t = datetime.fromisoformat(r["intervalStart"])
            if r["itemId"] != item_id or not start <= t <= end:
                raise ValueError(f"record outside the request ({item_id}, {iso_ms(start)}..{iso_ms(end)}): {r}")
    return check


def chunks():
    """(first day, last day) of each request window: CHUNK_DAYS Europe/Prague days, the last one shorter."""
    d = FIRST
    while d <= LAST:
        yield d, min(d + timedelta(days=CHUNK_DAYS - 1), LAST)
        d += timedelta(days=CHUNK_DAYS)


def archive(client, con, work):
    items = client.get_json(f"{FEED}/items.json.gz", f"{API}/items", body={}, check=is_list)
    layouts = {it["id"]: client.get_json(f"{FEED}/layout/{it['id']}.json.gz", f"{API}/intersection-layout",
                                         body={"itemId": it["id"]})
               for it in items}
    files = []
    for first, last in chunks():
        start, end = prague_day_utc(first)[0], prague_day_utc(last)[1] - timedelta(milliseconds=1)
        for it in items:
            rel = f"{FEED}/detector-data/{first}/{it['id']}.json.gz"
            client.get_json(rel, f"{API}/reports/aggregated-detector-data",
                            body={"itemId": it["id"], "from": iso_ms(start), "to": iso_ms(end)},
                            check=records_within(it["id"], start, end))
            files.append(client.raw / rel)
        print(f"  detector data {first}..{last}: {len(items)} controllers", file=sys.stderr)

    rows_table(con, "controllers_raw", [("id", "VARCHAR"), ("name", "VARCHAR"), ("class", "VARCHAR"),
                                        ("producer", "VARCHAR"), ("address", "VARCHAR"),
                                        ("operating_status", "VARCHAR"), ("lon", "DOUBLE"), ("lat", "DOUBLE")],
               [(it["id"], it.get("name"), it.get("class"), it.get("producer"), it.get("address"),
                 it.get("operatingStatus"), *((it.get("position") or {}).get("coordinates") or (None, None)))
                for it in items])
    controllers = write_table(con, work, "invipo_controllers", "SELECT * FROM controllers_raw")
    elements = []
    for item_id, layout in layouts.items():
        for lay in layout if isinstance(layout, list) else [layout]:
            for e in lay.get("elements") or []:
                pos, scale = e.get("position") or {}, e.get("scale") or {}
                elements.append((item_id, e.get("type"), e.get("element"), e.get("name"), e.get("no"), pos.get("x"),
                                 pos.get("y"), e.get("rotation"), scale.get("x"), scale.get("y"), e.get("opacity")))
    rows_table(con, "layout_raw", [("item_id", "VARCHAR"), ("type", "VARCHAR"), ("element", "VARCHAR"),
                                   ("name", "VARCHAR"), ("no", "BIGINT"), ("x", "DOUBLE"), ("y", "DOUBLE"),
                                   ("rotation", "DOUBLE"), ("scale_x", "DOUBLE"), ("scale_y", "DOUBLE"),
                                   ("opacity", "DOUBLE")], elements)
    layout_table = write_table(con, work, "invipo_layout", "SELECT * FROM layout_raw")

    columns = "{" + ", ".join(f"{k}: '{v}'" for k, v in DETECTOR_COLUMNS.items()) + "}"
    data = write_table(con, work, "invipo_detector_data", f"""
        SELECT itemId AS item_id, controllerId AS controller_id, detectorId AS detector_id,
               intervalStart::TIMESTAMPTZ AS interval_start, intervalEnd::TIMESTAMPTZ AS interval_end,
               vehiclesPerHour AS vehicles_per_hour, originalVehiclesPerHour AS original_vehicles_per_hour,
               CASE WHEN vehiclesPerHour % 6 = 0 THEN vehiclesPerHour // 6 END AS vehicles,
               isValid AS is_valid, isProcessed AS is_processed, id AS record_id
        FROM read_json({sql_list(files)}, format='array', columns={columns})""", time_column="interval_start")

    n_days = len(list(days(FIRST, LAST)))
    s = con.execute("""
        SELECT count(DISTINCT item_id), count(DISTINCT (item_id, detector_id)),
               count(DISTINCT (item_id, (interval_start AT TIME ZONE 'Europe/Prague')::DATE)),
               count(DISTINCT (interval_start AT TIME ZONE 'Europe/Prague')::DATE),
               count(*) FILTER (WHERE vehicles_per_hour = 0),
               count(*) FILTER (WHERE vehicles_per_hour IS NULL),
               count(*) FILTER (WHERE vehicles IS NULL AND vehicles_per_hour IS NOT NULL),
               count(*) FILTER (WHERE NOT is_valid),
               count(*) FILTER (WHERE vehicles_per_hour IS DISTINCT FROM original_vehicles_per_hour),
               count(*) - count(DISTINCT (item_id, detector_id, interval_start)),
               count(*) - count(DISTINCT record_id),
               count(*) FILTER (WHERE epoch(interval_start)::BIGINT % 600 <> 0
                                OR interval_end - interval_start <> INTERVAL 10 MINUTE)
        FROM invipo_detector_data""").fetchone()
    silent = [r[0] for r in con.execute("""SELECT name FROM invipo_controllers WHERE id NOT IN
                                           (SELECT DISTINCT item_id FROM invipo_detector_data) ORDER BY name""")
              .fetchall()]
    odd = con.execute("""
        SELECT c.name, list(DISTINCT d.vehicles_per_hour % 6 ORDER BY d.vehicles_per_hour % 6)
        FROM invipo_detector_data d JOIN invipo_controllers c ON c.id = d.item_id
        WHERE d.vehicles IS NULL AND d.vehicles_per_hour IS NOT NULL GROUP BY ALL ORDER BY ALL""").fetchall()
    no_layout = sum(1 for lay in layouts.values() if not lay or not (lay[0] if isinstance(lay, list) else lay)
                    .get("elements"))
    notes = [
        f"Detector data for Europe/Prague days {FIRST}..{LAST} ({n_days} days) in {CHUNK_DAYS}-day windows: "
        f"{len(files)} requests ({len(items)} controllers incl. disabled ones). Nothing left unfetched.",
        f"{s[0]} of {len(items)} controllers have records, {s[1]} detectors (vehicle, tram DT*, pedestrian DP*). "
        f"Controllers without any record: {'; '.join(silent) or 'none'}.",
        f"Controller-days with at least one record: {s[2]} of {len(items) * n_days}; days with any record: "
        f"{s[3]} of {n_days}.",
        "The provider mostly does not store zero intervals: an absent interval is zero traffic or an outage. "
        f"Explicit vehicles_per_hour = 0: {s[4]} rows; NULL: {s[5]}.",
        f"vehicles = vehicles_per_hour / 6 (count per 10 min), NULL when not divisible by 6: {s[6]} rows ("
        + ("; ".join(f"{name}: remainders {r}" for name, r in odd) or "none") + "). "
        f"is_valid false: {s[7]}; processed differs from original: {s[8]}.",
        f"Duplicate (item, detector, interval_start): {s[9]}; duplicate record ids: {s[10]}; off the 10-min grid "
        f"or not 10 min long: {s[11]}.",
        f"Layouts are in image pixels, not georeferenced; controllers without layout elements: {no_layout}. "
        "Layout element `no` is the detectorId of the detector data.",
        "The `to` bound of aggregated-detector-data is inclusive of intervalStart (probe 21 Nov 2026), hence "
        "windows end 1 ms before the next local midnight.",
    ]
    return {**SOURCE, "tables": [data, controllers, layout_table], "notes": notes}
