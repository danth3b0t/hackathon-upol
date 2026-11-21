"""Telraam camera counts on the three Olomouc segments, full public history, without an API key.

Uses the telraam.net website endpoints (route-optimizer used the per-day direction chart): per month the hourly
totals with camera uptime (`pctUp`), per day the hourly counts per direction. Both are labelled in the segment's
local time. An hour with zero uptime is missing, never zero traffic.
"""
import json
import sys
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

from .common import days, rows_table, write_table

FEED = "telraam"
SITE = "https://telraam.net/api"
SEGMENTS = {9000009871: "17. listopadu, faculty front", 9000009799: "17. listopadu, faculty side",
            9000012407: "Pevnost poznání"}
LAST = date(2026, 11, 20)  # last complete local day at the time of archiving
MODES = ("pedestrian", "bike", "car", "heavy", "night")
SOURCE = {
    "sources": [f"{SITE}/segments/id/{{segment}}",
                f"{SITE}/measurements-hour-barchart-pct-up/segments/{{segment}}/{{first}}/{{last}}",
                f"{SITE}/measurements-24-hour-chart-direction/segments/{{segment}}/{{day}}/{{day}}"],
    "licence": "CC BY-NC 4.0 (https://faq.telraam.net/en/category/1/general)",
    "attribution": "Telraam (telraam.net) and the camera hosts",
}


def has_segment(geo):
    if not geo.get("features"):
        raise ValueError("segment without features")


def is_hourly(d):
    if not isinstance(d.get("labels"), list) or not isinstance(d.get("data"), (dict, list)):
        raise ValueError("expected {labels, data}")
    if d["labels"] and any(len(v) != len(d["labels"]) for v in d["data"].values()):
        raise ValueError("series length differs from the labels")


def is_direction(d):
    if not isinstance(d.get("data"), dict):
        raise ValueError("expected {labels, data}")


def months(first, last):
    m = first.replace(day=1)
    while m <= last:
        yield m
        m = (m + timedelta(days=32)).replace(day=1)


def local_to_utc(naive, zone):
    """UTC instant of a local wall-clock time, or (None, issue) when DST makes it nonexistent or ambiguous."""
    t = naive.replace(tzinfo=zone)
    if t.astimezone(UTC).astimezone(zone).replace(tzinfo=None) != naive:
        return None, "nonexistent"
    if t.utcoffset() != naive.replace(tzinfo=zone, fold=1).utcoffset():
        return None, "ambiguous"
    return t.astimezone(UTC), None


def archive(client, con, work):
    hourly, direction, segments = {}, {}, []
    for seg in SEGMENTS:
        geo = client.get_json(f"{FEED}/segment/{seg}.json.gz", f"{SITE}/segments/id/{seg}", check=has_segment)
        props = geo["features"][0]["properties"]
        zone = ZoneInfo(props["timezone"])
        starts = [datetime.fromisoformat(i["first_data_package"]) for i in props["instances"]]
        ends = [datetime.fromisoformat(i["last_data_package"]) for i in props["instances"]]
        first = min(starts).astimezone(zone).date()
        segments.append((seg, SEGMENTS[seg], props["timezone"], min(starts), max(ends), len(starts),
                         json.dumps(geo["features"][0]["geometry"])))
        for m in months(first, LAST):
            a, b = max(first, m), min((m + timedelta(days=32)).replace(day=1) - timedelta(days=1), LAST)
            d = client.get_json(f"{FEED}/hourly/{seg}/{m:%Y-%m}.json.gz",
                                f"{SITE}/measurements-hour-barchart-pct-up/segments/{seg}/{a}/{b}", check=is_hourly)
            for i, label in enumerate(d["labels"]):
                hourly[(seg, label)] = {k: v[i] for k, v in d["data"].items()}
        for day in days(first, LAST):
            direction[(seg, day)] = client.get_json(
                f"{FEED}/direction/{seg}/{day}.json.gz",
                f"{SITE}/measurements-24-hour-chart-direction/segments/{seg}/{day}/{day}", check=is_direction)["data"]
        print(f"  segment {seg}: {first}..{LAST}", file=sys.stderr)

    # Per-direction counts are attached only where the day has 24 local hours, all 24 values per series and every
    # hour with uptime matches the hourly total within 1 (the website rounds each direction separately). The
    # endpoint drops hours without data, which shifts the series; the total check catches that.
    zones = {s[0]: ZoneInfo(s[2]) for s in segments}
    aligned, unaligned = set(), 0
    for (seg, day), data in direction.items():
        start = datetime.combine(day, datetime.min.time(), zones[seg])
        seconds = (datetime.combine(day + timedelta(days=1), datetime.min.time(), zones[seg]) - start).total_seconds()
        ok = seconds == 86400 and all(len(data.get(f"{m}_{s}") or []) == 24 for m in MODES for s in ("lft", "rgt"))
        for h in range(24) if ok else ():
            row = hourly.get((seg, f"{day} {h:02d}:00"))
            if row and row.get("pctUp") and any(abs(data[f"{m}_lft"][h] + data[f"{m}_rgt"][h] - row[m]) > 1
                                                for m in MODES):
                ok = False
                break
        if ok:
            aligned.add((seg, day))
        elif any(any(v) for v in data.values() if isinstance(v, list)):
            unaligned += 1

    issues, rows = {"nonexistent": 0, "ambiguous": 0}, []
    for (seg, label), r in sorted(hourly.items()):
        naive = datetime.strptime(label, "%Y-%m-%d %H:%M")
        utc, issue = local_to_utc(naive, zones[seg])
        if issue:
            issues[issue] += 1
        up = r.get("pctUp")
        measured = [r.get(m) for m in MODES] + [r.get("speed_V85")] + [r.get(f"{m}Uncertain") for m in MODES] \
            + [r.get("speed_V85Uncertain")]
        dir_data = direction[(seg, naive.date())] if (seg, naive.date()) in aligned else None
        measured += [dir_data[f"{m}_{s}"][naive.hour] if dir_data else None for m in MODES for s in ("lft", "rgt")]
        # no uptime: missing, not zero
        rows.append((seg, label, naive.date(), utc, issue, up, *(v if up else None for v in measured)))
    columns = ([("segment_id", "BIGINT"), ("local_label", "VARCHAR"), ("local_date", "DATE"),
                ("hour_start", "TIMESTAMPTZ"), ("local_time_issue", "VARCHAR"), ("uptime", "DOUBLE")]
               + [(m, "DOUBLE") for m in MODES] + [("speed_v85", "DOUBLE")]
               + [(f"{m}_uncertain", "DOUBLE") for m in MODES] + [("speed_v85_uncertain", "DOUBLE")]
               + [(f"{m}_{s}", "DOUBLE") for m in MODES for s in ("lft", "rgt")])
    rows_table(con, "telraam_raw", columns, rows)
    table = write_table(con, work, "telraam_hourly", "SELECT * FROM telraam_raw", time_column="hour_start")
    rows_table(con, "segments_raw", [("segment_id", "BIGINT"), ("name", "VARCHAR"), ("timezone", "VARCHAR"),
                                     ("first_data", "TIMESTAMPTZ"), ("last_data", "TIMESTAMPTZ"),
                                     ("instances", "BIGINT"), ("geometry", "VARCHAR")], segments)
    seg_table = write_table(con, work, "telraam_segments", "SELECT * FROM segments_raw")

    per_seg = con.execute("""
        SELECT segment_id, min(local_label), max(local_label), count(*), count(*) FILTER (WHERE uptime > 0),
               count(*) FILTER (WHERE uptime > 0 AND uptime < 1), count(*) FILTER (WHERE car_lft IS NOT NULL)
        FROM telraam_hourly GROUP BY ALL ORDER BY ALL""").fetchall()
    notes = [
        "Per segment (local labels first..last, hours listed, hours with uptime, hours with partial uptime, hours "
        "with direction split): " + "; ".join(f"{s} {a}..{b}: {n}, {u}, {p}, {d}" for s, a, b, n, u, p, d in per_seg)
        + ".",
        "Hours with uptime 0 have NULL counts (the website reports 0 there). Counts are as published; partial-uptime "
        "hours are not scaled. `night` is published apart from the modes (dark hours, mode-specific counts are 0 "
        "then); the endpoint does not document it.",
        f"Local labels converted with the segment's time zone; nonexistent (spring) {issues['nonexistent']} and "
        f"ambiguous (autumn) {issues['ambiguous']} labels keep hour_start NULL.",
        f"Direction split (lft/rgt relative to the drawn segment) attached on {len(aligned)} segment-days; "
        f"{unaligned} days with direction data were not attached (DST day, fewer than 24 values or totals that do "
        "not match the hourly series within 1).",
        "The documented Telraam API (telraam-api.net) needs a key and was not used.",
    ]
    return {**SOURCE, "tables": [table, seg_table], "notes": notes}
