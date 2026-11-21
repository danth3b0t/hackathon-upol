"""Build the planner's hourly platform summary from a DPMO fixed-schedule feed."""

import argparse
import csv
import datetime as dt
import hashlib
import io
import json
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

WEEKDAYS = "monday tuesday wednesday thursday friday saturday sunday".split()


def build(archive, day):
    with ZipFile(archive) as feed:
        def table(name):
            with feed.open(name + ".txt") as raw:
                yield from csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8-sig"))

        info = next(table("feed_info"))
        if not info["feed_start_date"] <= day.strftime("%Y%m%d") <= info["feed_end_date"]:
            raise ValueError("The requested civil date is outside this feed's validity")
        if "frequencies.txt" in feed.namelist() and next(table("frequencies"), None):
            raise ValueError("A frequency-based feed needs expansion before aggregation")
        calendar = list(table("calendar")) if "calendar.txt" in feed.namelist() else []
        exceptions = list(table("calendar_dates")) if "calendar_dates.txt" in feed.namelist() else []

        def active_services(service_day):
            key = service_day.strftime("%Y%m%d")
            weekday = WEEKDAYS[service_day.weekday()]
            ids = {r["service_id"] for r in calendar
                   if r["start_date"] <= key <= r["end_date"] and r[weekday] == "1"}
            for r in exceptions:
                if r["date"] == key:
                    if r["exception_type"] == "1":
                        ids.add(r["service_id"])
                    elif r["exception_type"] == "2":
                        ids.discard(r["service_id"])
            return ids

        routes = {r["route_id"]: (r["route_short_name"], {"0": "tram", "3": "bus"}[r["route_type"]])
                  for r in table("routes") if r["route_type"] in ("0", "3")}
        trips = {r["trip_id"]: (r["service_id"], routes[r["route_id"]])
                 for r in table("trips") if r["route_id"] in routes}
        stops = {r["stop_id"]: r for r in table("stops")}
        services_by_age = {}
        calls = defaultdict(lambda: defaultdict(lambda: [0] * 24))
        for row in table("stop_times"):
            if row["trip_id"] not in trips or (row["pickup_type"] == "1" and row["drop_off_type"] == "1"):
                continue
            time = row["departure_time"] or row["arrival_time"]
            if not time:
                raise ValueError("Cannot assign an untimed stop call to an hour")
            age, hour = divmod(int(time.split(":")[0]), 24)
            if age not in services_by_age:
                services_by_age[age] = active_services(day - dt.timedelta(days=age))
            service_id, route = trips[row["trip_id"]]
            if service_id in services_by_age[age]:
                calls[row["stop_id"]][route][hour] += 1

        platforms = []
        for stop_id in sorted(calls):
            s = stops[stop_id]
            lines = [{"name": name, "mode": mode, "hours": hours}
                     for (name, mode), hours in sorted(calls[stop_id].items())]
            platforms.append({"id": stop_id, "name": s["stop_name"],
                              "lon": round(float(s["stop_lon"]), 6), "lat": round(float(s["stop_lat"]), 6),
                              "lines": lines})
    return {"date": day.isoformat(), "feedVersion": info["feed_version"],
            "sourceSha256": hashlib.sha256(archive.read_bytes()).hexdigest(), "platforms": platforms}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("gtfs_zip", type=Path)
    parser.add_argument("date", type=dt.date.fromisoformat)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = build(args.gtfs_zip, args.date)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
