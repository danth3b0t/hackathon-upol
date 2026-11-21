"""Milestone 3: build the citywide Olomouc SUMO network from pinned inputs and audit it.

  pipeline/inputs/osm/                 pinned Overpass responses: roads + trams + turn restrictions, municipal boundary
  pipeline/inputs/network.lock.json    their SHA-256, queries, endpoint and OSM data timestamp, and the Invipo
                                       controller positions (refreshed from data/work/archive/ when present)
  pipeline/inputs/net-patches/         netdiff.py -i patches applied on import (see its README)
  data/work/net/                       Overpass cache, build/, rebuild/ (determinism check), smoke/
  public/data/network.geojson          edges for the map
  public/data/network-audit.json       checks, counts and located problems

Exits with status 1 after writing both outputs if a check fails.
Usage (from closure-simulator/): uv run --directory pipeline python -m network [--offline]
"""
import argparse
import json
import sys
from importlib.metadata import version

from . import ROOT, WORK
from .audit import SHARE_TARGET, TYPES, audit, smoke
from .build import OPTIONS, TYPEMAPS, build, digest
from .export import geojson
from .fetch import controllers, pinned

OUT = ROOT / "public" / "data"


def check(id_, label, value, target, ok):
    return {"id": id_, "label": label, "value": value, "target": target, "pass": bool(ok)}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--offline", action="store_true", help="use only the pinned inputs; never contact Overpass")
    args = ap.parse_args(argv)
    boundary, osm, lock = pinned(args.offline)
    ctrl = controllers(lock)

    net, patches, forced = build(osm, WORK / "build", controllers=ctrl)
    rebuilt, _, _ = build(osm, WORK / "rebuild", controllers=ctrl)
    result = audit(WORK / "build", osm, boundary, ctrl)
    run = smoke(net, WORK / "smoke")
    comp = result["component"]
    with_signals = [c for c in result["controllers"] if c["osmSignals"]]
    at_tls = sum(c["tls"] for c in with_signals)
    acc = result["access"]
    checks = [
        check("rebuild_identical",
              "Nové sestavení ze zafixovaných vstupů dává shodnou síť (SHA-256 bez hlavičky)",
              digest(rebuilt), digest(net), digest(rebuilt) == digest(net)),
        check("main_component_share", "Podíl úseků ve městě v největší silně souvislé síti pro osobní auta",
              round(comp["share"], 4), f"≥ {SHARE_TARGET}", comp["share"] >= SHARE_TARGET),
        check("controllers_tls",
              "Řadiče Invipo se světelnými signály v OSM do 30 m mají v síti SSZ do 30 m",
              f"{at_tls}/{len(with_signals)}", f"{len(with_signals)}/{len(with_signals)}",
              at_tls == len(with_signals)),
        check("access_applied",
              f"OSM omezení vjezdu promítnutá do sítě (cesty se zákazem pro osobní auta; dalších "
              f"{acc['serviceOnlyWays']} jen pro dopravní obsluhu je vedeno zvlášť)",
              f"{acc['applied']}/{acc['inNetwork']}", f"{acc['inNetwork']}/{acc['inNetwork']}",
              acc["applied"] == acc["inNetwork"]),
        check("smoke_teleports", "Teleporty v hodinovém mikro testu s nízkou poptávkou", run["teleports"]["total"],
              0, run["teleports"]["total"] == 0),
        check("smoke_arrived", "Všechna vozidla mikro testu dojela do cíle", run["arrived"], run["trips"],
              run["arrived"] == run["trips"]),
    ]
    problems = result["problems"]
    report = {
        "title": "Silniční síť Olomouce pro SUMO 1.28 – audit",
        "command": "uv run --directory pipeline python -m network --offline",
        "sumo": version("eclipse-sumo"),
        "area": lock["area"],
        "inputs": {k: {f: v[f] for f in ("sha256", "bytes", "osmBase", "endpoint", "retrieved")}
                   for k, v in lock["files"].items()},
        "netconvert": {"options": OPTIONS, "typemaps": [t.name for t in TYPEMAPS], "patches": patches,
                       "controllerSignals": forced},
        "netSha256": digest(net),
        "counts": result["counts"],
        "component": {**{k: comp[k] for k in ("root", "size", "inCity")}, "outsideImportBugs": result["outsideBugs"]},
        "controllers": result["controllers"],
        "access": acc,
        "smoke": run,
        "checks": checks,
        "problemTypes": [{"type": k, "label": v, "count": sum(p["type"] == k for p in problems)}
                         for k, v in TYPES.items()],
        "problems": problems,
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "network-audit.json").write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n")
    n = geojson(WORK / "build", result["main"], result["passenger"], problems, OUT / "network.geojson")
    print(f"{n} edges -> {OUT / 'network.geojson'} ({(OUT / 'network.geojson').stat().st_size / 1e6:.1f} MB)")
    for c in checks:
        print(f"{'PASS' if c['pass'] else 'FAIL'} {c['id']}: {c['value']} (target {c['target']})")
    for t in report["problemTypes"]:
        print(f"  {t['count']:5d} {t['type']}")
    if not all(c["pass"] for c in checks):
        sys.exit(1)


if __name__ == "__main__":
    main()
