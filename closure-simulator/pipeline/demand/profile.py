"""Hourly departure profile of an average weekday from archived counts of sensors that are NOT held out.

Sources: EnCLOD profiles matched to the network in sensors.json (VJEZD + |VYJEZD|, the only columns that reconcile)
and Invipo vehicle detectors (members of the approaches in sensors.json; 10-minute `vehicles`, or veh/h / 6 where
only that is stored), summed per controller. Every held-out id in
events.json `heldOutSensors` is dropped before anything is aggregated: EnCLOD profile ids and Invipo detector ids.

Per sensor: Monday-Friday local dates outside public holidays and 24 Dec - 1 Jan, days below MIN_DAY_SHARE of the
sensor's median day dropped as partial (outages), mean per local hour, normalised to sum 1. Sensors with fewer than
MIN_DAYS such days are dropped. The profile is the unweighted mean of the sensor shares, so busy roads do not
dominate.
"""
import json
from collections import defaultdict
from datetime import date, timedelta
from statistics import median

import duckdb

from archive.common import sql_str

MIN_DAY_SHARE = 0.6
MIN_DAYS = 10
FIXED_HOLIDAYS = ((1, 1), (5, 1), (5, 8), (7, 5), (7, 6), (9, 28), (10, 28), (11, 17), (12, 24), (12, 25), (12, 26))


def easter(year):
    """Gregorian Easter Sunday (anonymous Gregorian algorithm)."""
    a, b, c = year % 19, year // 100, year % 100
    d, e = b // 4, b % 4
    g = (8 * b + 13) // 25
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    l_ = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l_) // 451
    month, day = divmod(h + l_ - 7 * m + 114, 31)
    return date(year, month, day + 1)


def ordinary_weekday(d):
    """Mon-Fri, not a Czech public holiday (incl. Good Friday, Easter Monday), not 24 Dec - 1 Jan."""
    if d.weekday() >= 5 or (d.month, d.day) in FIXED_HOLIDAYS:
        return False
    if (d.month == 12 and d.day >= 24) or (d.month == 1 and d.day == 1):
        return False
    e = easter(d.year)
    return d not in (e - timedelta(days=2), e + timedelta(days=1))


def sensor_shares(rows, held_out):
    """rows: (unit id, sensor id, local date, local hour, count); a unit is what the holdout list names (an EnCLOD
    profile or an Invipo detector), a sensor what is profiled (the profile or the controller).
    Returns ({sensor: [24 shares]}, {sensor: valid days}, sorted held-out units seen)."""
    per = defaultdict(lambda: defaultdict(lambda: [0.0] * 24))
    dropped = set()
    for unit, sensor, d, hour, count in rows:
        if unit in held_out:
            dropped.add(unit)
            continue
        if ordinary_weekday(d):
            per[sensor][d][hour] += count
    shares, days = {}, {}
    for sensor, by_day in sorted(per.items()):
        totals = {d: sum(v) for d, v in by_day.items()}
        mid = median(totals.values())
        keep = [d for d, t in totals.items() if mid > 0 and t >= MIN_DAY_SHARE * mid]
        if len(keep) < MIN_DAYS:
            continue
        mean = [sum(by_day[d][h] for d in keep) / len(keep) for h in range(24)]
        total = sum(mean)
        shares[sensor], days[sensor] = [m / total for m in mean], len(keep)
    return shares, days, sorted(dropped)


def combine(shares):
    """Unweighted mean of per-sensor shares (sums to 1)."""
    if not shares:
        raise RuntimeError("no sensor left to derive the departure profile from")
    n = len(shares)
    return [sum(s[h] for s in shares.values()) / n for h in range(24)]


def archive_rows(archive, sensors_json, events_json):
    """Hourly local counts per unit from the archive (a row iterator), for the sensors described above; plus the
    held-out set and how many units were asked for."""
    sensors = json.loads(sensors_json.read_text())["sensors"]
    held_out = set(json.loads(events_json.read_text())["heldOutSensors"])
    enclod = sorted(s["id"].split(":", 1)[1] for s in sensors if s["source"] == "enclod" and s["status"] == "matched")
    detectors = sorted({m for s in sensors if s["source"] == "invipo" for m in s.get("members", [])})
    con = duckdb.connect()
    con.execute("SET TimeZone = 'Europe/Prague'")
    con.execute("CREATE TEMP TABLE e (id VARCHAR)")
    con.executemany("INSERT INTO e VALUES (?)", [(i,) for i in enclod])
    con.execute("CREATE TEMP TABLE d (id VARCHAR)")
    con.executemany("INSERT INTO d VALUES (?)", [(i,) for i in detectors])
    cur = con.execute(f"""
        SELECT 'enclod:' || PROFIL_ID, 'enclod:' || PROFIL_ID, CAST(CAS AS DATE), hour(CAS),
               sum(VJEZD + abs(VYJEZD))
        FROM read_parquet({sql_str(archive / 'enclod_counts.parquet')}) JOIN e ON PROFIL_ID = e.id
        GROUP BY ALL
        UNION ALL
        SELECT 'invipo:' || item_id || ':' || detector_id, 'invipo:' || item_id, CAST(interval_start AS DATE),
               hour(interval_start), sum(coalesce(vehicles, vehicles_per_hour / 6))
        FROM read_parquet({sql_str(archive / 'invipo_detector_data.parquet')})
        JOIN d ON 'invipo:' || item_id || ':' || detector_id = d.id
        GROUP BY ALL
        ORDER BY ALL""")

    def rows():
        while batch := cur.fetchmany(100_000):
            yield from batch
    return rows(), held_out, {"enclodProfiles": len(enclod), "invipoVehicleDetectors": len(detectors)}
