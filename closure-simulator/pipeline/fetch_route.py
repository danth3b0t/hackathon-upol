"""Road geometry for the bottleneck playback: one driving route along Velkomoravská through bridge 35-147..1.

The test network stays synthetic (straight, fixed lengths); this geometry only places it on the map.
Usage: uv run --project pipeline python pipeline/fetch_route.py
"""
import json
import urllib.request
from datetime import date
from pathlib import Path

import truststore

# eastbound along Velkomoravská and Lipenská (road 635), long enough for the 5.7 km long-storage control
URL = ("https://router.project-osrm.org/route/v1/driving/17.24085,49.58199;17.3300,49.5880"
       "?overview=full&geometries=geojson")
OUT = Path(__file__).resolve().parent / "inputs" / "velkomoravska_route.json"


def main():
    truststore.inject_into_ssl()
    with urllib.request.urlopen(URL, timeout=60) as r:
        d = json.load(r)
    if d.get("code") != "Ok":
        raise RuntimeError(d)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "source": URL, "retrieved": date.today().isoformat(),
        "attribution": "© OpenStreetMap contributors (ODbL), route by OSRM",
        "coordinates": d["routes"][0]["geometry"]["coordinates"],
    }, indent=0) + "\n")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
