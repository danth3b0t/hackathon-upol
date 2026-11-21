"""Narrow retrieval of the raw EnCLOD quarter-hours used by replay.py (two 17. listopadu sites, Oct-Nov 2025).

Only needed when the shared cache (route-optimizer/scripts/.cache/enclod_autumn2025.json) is absent.
Usage: uv run --project pipeline python pipeline/fetch_enclod.py [--out data/raw/enclod_17listopadu_2025-10_11.json]
"""
import argparse
import json
import urllib.parse
import urllib.request
from pathlib import Path

import truststore

from replay import COUNTS_URL, EXTRACT_UTC, ROOT, SITES

FIELDS = "PROFIL_ID,TIMESTAMP,INTENZITA,VJEZD,VYJEZD,RYCHLOST_DO_30,RYCHLOST_30_60,RYCHLOST_NAD_60"
PAGE = 2000


def fetch():
    ids = ", ".join(f"'{s['id']}'" for s in SITES)
    where = (f"PROFIL_ID IN ({ids}) AND TIMESTAMP >= '{EXTRACT_UTC[0][:10]}' "
             f"AND TIMESTAMP < '{EXTRACT_UTC[1][:10]}'")
    rows, offset = [], 0
    while True:
        query = urllib.parse.urlencode({"where": where, "outFields": FIELDS, "orderByFields": "OBJECTID",
                                        "resultOffset": offset, "resultRecordCount": PAGE, "f": "json"})
        with urllib.request.urlopen(f"{COUNTS_URL}/query?{query}", timeout=180) as r:
            d = json.load(r)
        if "error" in d:
            raise RuntimeError(d["error"])
        rows += [f["attributes"] for f in d["features"]]
        if len(d["features"]) < PAGE:
            return rows
        offset += PAGE


def main():
    truststore.inject_into_ssl()  # verify TLS against the operating system's trust store
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT / "data" / "raw" / "enclod_17listopadu_2025-10_11.json"))
    out = Path(ap.parse_args().out)
    rows = fetch()
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(rows))
    print(f"wrote {len(rows)} rows to {out}")


if __name__ == "__main__":
    main()
