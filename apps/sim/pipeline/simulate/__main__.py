"""M5 · workstream H: citywide weekday simulation (SUMO 1.28 meso-LTM, duaIterate Gawron) and closure runner.

  base   network snapshot + demand (data/work/demand/ prior, else a flagged placeholder) + DUA
         -> data/work/sim/base/, public/data/traffic/base.json
  run    closure of edges for a window of hours, with a paired base run (common random numbers)
         -> data/work/sim/cache/<namespace>/<id>.json
  serve  local API on 127.0.0.1:8765 (POST /api/scenario, GET /api/scenario/<id>), proxied by Vite as /api

Usage (from closure-simulator/):
  uv run --directory pipeline python -m simulate base [--max-iterations N]
  uv run --directory pipeline python -m simulate run --closed EDGE[,EDGE...] --window FROM TO
  uv run --directory pipeline python -m simulate serve [--port 8765] [--base-dir PATH] [--cache-dir PATH]
"""
import argparse
import json
import sys
from pathlib import Path

from . import DEMAND, GEOJSON, NET, OUT, WORK
from . import base as base_mod
from . import scenario, serve

BASE = WORK / "base"


def cmd_base(args):
    r = base_mod.build(NET, GEOJSON, BASE, OUT / "base.json", DEMAND, args.max_iterations)
    d = r["demand"]
    print(f"demand {d['kind']}: {d['trips']} trips; runId {r['meta']['runId']}")
    for i in r["iterations"]:
        print(f"  step {i['step']:3d}  mean trip {i['meanTripS']:8.1f} s  arrived {i['arrived']}  wall {i['wallS']} s")
    f = r["final"]
    print(f"converged {r['converged']} (rel. std of mean trip time over the last iterations "
          f"{r['relStdLastIterations']}, target < {base_mod.CONVERGENCE['maxRelStd']})")
    print(f"final: loaded {f['loaded']}, arrived {f['arrived']}, teleports {f['teleports']['total']}, "
          f"drained {r['drained']} at {f['endS'] / 3600:.2f} h; total {r['runtimeS']} s")
    print(f"wrote {OUT / 'base.json'}")


def cmd_run(args):
    base = base_mod.load(BASE)
    try:
        closed, window = scenario.validate({"closed": args.closed.split(","), "window": args.window}, base)
    except scenario.Invalid as e:
        sys.exit(str(e))
    result = scenario.run(base, closed, window)
    sid = result["id"]
    cache = scenario.CACHE / scenario.namespace(base)
    scenario.store(result, cache)
    d, r = result["delta"], result["report"]
    print(json.dumps({"id": sid, "closed": closed, "window": window, "vehHours": d["vehHours"],
                      "unfinished": d["unfinished"], **r}, ensure_ascii=False))
    for a in d["affected"]:
        print(f"  {a['dFlow']:+6d} veh/h  {a['dDelayS'] if a['dDelayS'] is not None else '–':>7} s  {a['edge']}  "
              f"{a['name'] or ''}")
    print(f"wrote {cache / (sid + '.json')}")


def cmd_serve(args):
    service = serve.Service(base_mod.load(args.base_dir), cache=args.cache_dir)
    httpd = serve.server(service, port=args.port)
    print(f"serving http://127.0.0.1:{args.port}/api/scenario (base {service.base['runId']})")
    httpd.serve_forever()


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("base")
    b.add_argument("--max-iterations", type=int, default=base_mod.MAX_ITERATIONS)
    r = sub.add_parser("run")
    r.add_argument("--closed", required=True, help="comma-separated SUMO edge ids")
    r.add_argument("--window", required=True, nargs=2, type=int, metavar=("FROM", "TO"), help="hours, e.g. 6 10")
    s = sub.add_parser("serve")
    s.add_argument("--base-dir", type=Path, default=BASE, help="immutable base snapshot")
    s.add_argument("--cache-dir", type=Path, help="results, paired controls and scratch (default: beside base dir)")
    s.add_argument("--port", type=int, default=8765)
    args = ap.parse_args(argv)
    {"base": cmd_base, "run": cmd_run, "serve": cmd_serve}[args.cmd](args)


if __name__ == "__main__":
    main()
