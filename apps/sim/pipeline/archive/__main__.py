"""Archive the public Olomouc traffic feeds and pin what was archived.

raw responses (cached, resumable, gzip)  -> data/raw/archive/<feed>/...
normalised tables (explicit UTC)         -> data/work/archive/<table>.parquet
sources, licence, requests, rows, span and canonical SHA-256 per feed -> pipeline/inputs/archive-manifest.json

Usage (from closure-simulator/): uv run --directory pipeline python -m archive [--offline] [--feeds enclod,invipo,...]
--offline rebuilds Parquet and manifest from the raw cache alone and fails on any missing response.
"""
import argparse
import json
import sys

import truststore

from . import enclod, events, gtfs, invipo, rsd, telraam
from .common import RAW, ROOT, WORK, Client, connect, requests_summary

FEEDS = {"enclod": enclod, "invipo": invipo, "events": events, "telraam": telraam, "gtfs": gtfs, "rsd": rsd}
MANIFEST = ROOT / "pipeline" / "inputs" / "archive-manifest.json"
NOT_ARCHIVED = {
    "citiq": "EnCLOD via CITIQ (iot.citiq.cloud) not archived: it throttles for hours after ~12 requests "
             "(research/01). It is the only EnCLOD source after 18 May 2026.",
    "weather": "Not archived in this pass (ČHMÚ Olomouc-Holice, Invipo/OpenWeatherMap).",
}


def main():
    truststore.inject_into_ssl()  # verify TLS against the operating system's trust store
    ap = argparse.ArgumentParser(prog="python -m archive")
    ap.add_argument("--offline", action="store_true", help="rebuild from the raw cache only")
    ap.add_argument("--feeds", default=",".join(FEEDS), help=f"comma-separated subset of {','.join(FEEDS)}")
    args = ap.parse_args()
    selected = args.feeds.split(",")
    unknown = [f for f in selected if f not in FEEDS]
    if unknown:
        ap.error(f"unknown feeds: {unknown}")

    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    entries = manifest.get("feeds", {})
    client = Client(offline=args.offline)
    for name in selected:
        print(f"{name}: {'rebuilding offline' if args.offline else 'archiving'}", file=sys.stderr)
        before = client.fetched
        entry = FEEDS[name].archive(client, connect(), WORK)
        summary = requests_summary(RAW, name)
        entries[name] = {**{k: entry[k] for k in ("sources", "licence", "attribution")}, **summary,
                         **{k: v for k, v in entry.items() if k not in ("sources", "licence", "attribution")}}
        for t in entry["tables"]:
            print(f"  {t['name']}: {t['rows']} rows, {t['min_utc']} .. {t['max_utc']}, sha256 {t['sha256'][:12]}",
                  file=sys.stderr)
        for f in entry.get("files", []):
            print(f"  {f['name']}: {f['bytes']} bytes, sha256 {f['sha256'][:12]}", file=sys.stderr)
        print(f"  {client.fetched - before} new requests, {summary['requests']} cached responses", file=sys.stderr)
        manifest = {
            "about": "Public Olomouc traffic feeds archived by pipeline/archive. sha256 = canonical serialisation of "
                     "each normalised table (header with column names/types, one JSON array per row, rows sorted "
                     "bytewise, UTC ISO timestamps); for files kept as-is, sha256 of the bytes.",
            "feeds": {k: entries[k] for k in FEEDS if k in entries},
            "not_archived": NOT_ARCHIVED,
        }
        MANIFEST.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
