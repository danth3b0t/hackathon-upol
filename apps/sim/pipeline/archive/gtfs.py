"""DPMO GTFS: the current zip stored as received and pinned by the SHA-256 of its bytes."""
import csv
import hashlib
import io
import zipfile

from .common import shown

FEED = "gtfs"
URL = "https://www.dpmo.cz/doc/dpmo-olomouc-cz.zip"
REQUIRED = ("agency.txt", "stops.txt", "routes.txt", "trips.txt", "stop_times.txt")
SOURCE = {
    "sources": [URL, "https://www.dpmo.cz/informace-pro-cestujici/jizdni-rady/jizdni-rady-gtfs/"],
    "licence": "DPMO terms (https://dpmo.cz/doc/dpmo-podminky-vyuzivani-dat-jizdnich-radu.pdf): free use incl. "
               "commercial; no redistribution of the files as a standalone data product without written consent",
    "attribution": "Zdroj dopravních dat: Dopravní podnik města Olomouce, a.s. – www.dpmo.cz",
}


def is_gtfs(data):
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile as e:
        raise ValueError("GTFS download is not a zip file") from e
    missing = [f for f in REQUIRED if f not in z.namelist()]
    if missing or z.testzip():
        raise ValueError(f"GTFS zip incomplete or corrupt (missing {missing})")


def read_csv(z, name):
    with z.open(name) as f:
        return list(csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig")))


def archive(client, con, work):
    rel = f"{FEED}/dpmo-olomouc-cz.zip"
    data = client.get(rel, URL, check=is_gtfs)
    z = zipfile.ZipFile(io.BytesIO(data))
    rows = {name: len(read_csv(z, name)) for name in sorted(z.namelist()) if name.endswith(".txt")}
    info = read_csv(z, "feed_info.txt")[0] if "feed_info.txt" in rows else {}
    calendar = read_csv(z, "calendar.txt") if "calendar.txt" in rows else []
    service = [min((c["start_date"] for c in calendar), default=None), max((c["end_date"] for c in calendar),
                                                                          default=None)]
    file = {"name": "dpmo-olomouc-cz.zip", "path": shown(client.raw / rel), "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), "rows": rows}
    notes = [
        f"Stored as received, not normalised. feed_info: version {info.get('feed_version')}, "
        f"{info.get('feed_start_date')}..{info.get('feed_end_date')}; calendar.txt service "
        f"{service[0]}..{service[1]} (local service dates, no UTC instants).",
        "Only the version current at retrieval. DPMO links no older versions; transit.land refused access "
        "(research/01), so the Nov 2025 timetable is not archived.",
    ]
    return {**SOURCE, "tables": [], "files": [file], "notes": notes}
