"""M5 · workstream H: citywide weekday simulation (SUMO 1.28 meso-LTM, duaIterate Gawron) and closure runner.

  base   network snapshot + demand (data/work/demand/ prior, else a flagged placeholder) + DUA
         -> data/work/sim/base/, public/data/traffic/base.json
  run    --spec FILE: full-day day-run (apps/sim/CONTRACT.md), JSON lines on stdout
         --closed/--window: prototype closure of edges for a window of hours (paired base run)
         -> data/work/sim/cache/<namespace>/<id>.json
  serve  local API on 127.0.0.1:8765 (POST /api/scenario, GET /api/scenario/<id>), proxied by Vite as /api

Usage (from closure-simulator/):
  uv run --directory pipeline python -m simulate base [--max-iterations N]
  uv run --directory pipeline python -m simulate run --spec SPEC.json --progress jsonl [--cache-dir D] [--base-root D]
  uv run --directory pipeline python -m simulate run --closed EDGE[,EDGE...] --window FROM TO
  uv run --directory pipeline python -m simulate serve [--port 8765] [--base-dir PATH] [--cache-dir PATH]
"""
import argparse
import json
import signal
import sys
import traceback
from pathlib import Path

from . import DEMAND, GEOJSON, NET, OUT, WORK
from . import base as base_mod
from . import dayrun, scenario, serve
from . import snap as snap_mod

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


def emit(event):
    sys.stdout.write(json.dumps(event, ensure_ascii=False, separators=(",", ":")) + "\n")
    sys.stdout.flush()


def on_signal(signum, frame):
    dayrun.terminate_children()
    raise SystemExit(128 + signum)  # unwinds: scratch removed, nothing partial published


def cmd_spec(args):
    signal.signal(signal.SIGTERM, on_signal)
    signal.signal(signal.SIGINT, on_signal)
    try:
        raw = sys.stdin.read() if args.spec == "-" else Path(args.spec).read_text()
        try:
            spec = json.loads(raw)
        except ValueError:
            raise scenario.Invalid("Specifikace není platný JSON.") from None
        dayrun.execute(spec, base_root=args.base_root, cache_root=args.cache_dir, emit=emit)
    except scenario.Invalid as e:
        emit({"event": "error", "code": "invalid_spec", "message": str(e)})
        sys.exit(2)
    except dayrun.MissingBase as e:
        emit({"event": "error", "code": "missing_base", "message": str(e)})
        sys.exit(2)
    except Exception as e:
        traceback.print_exc()
        emit({"event": "error", "code": "engine", "message": f"Simulace selhala ({type(e).__name__})."})
        sys.exit(1)


def cmd_snap(args):
    try:
        raw = sys.stdin.read() if args.coords == "-" else Path(args.coords).read_text()
        try:
            spec = json.loads(raw)
        except ValueError:
            raise snap_mod.Invalid("Vstup není platný JSON.") from None
        emit(snap_mod.run(spec, args.base_root, args.cache_dir, args.geojson))
    except (snap_mod.Invalid, scenario.Invalid) as e:
        emit({"event": "error", "code": "invalid_spec", "message": str(e)})
        sys.exit(2)
    except dayrun.MissingBase as e:
        emit({"event": "error", "code": "missing_base", "message": str(e)})
        sys.exit(2)
    except Exception as e:
        traceback.print_exc()
        emit({"event": "error", "code": "engine", "message": f"Přiřazení objízdky k síti selhalo ({type(e).__name__})."})
        sys.exit(1)


def cmd_publish(args):
    """traffic/base-<day type>.json for the map = the engine's day state without closures (base routes re-simulated
    with the day-run engine, incl. night signals off), so the map's base and every day-run agree."""
    for dt in args.day_types:
        done = dayrun.execute({"day_type": dt, "subject": None, "background": []}, base_root=args.base_root,
                              cache_root=args.cache_dir, emit=lambda e: print(json.dumps(e), file=sys.stderr))
        r = json.loads(Path(done["path"]).read_bytes())
        for d in (OUT, OUT.parents[3] / "web" / "public" / "data" / "traffic"):
            target = d / f"base-{dt}.json"
            old = json.loads(target.read_bytes())["meta"] if target.exists() else {}
            meta = {**old, **{k: r["meta"][k] for k in ("sumo", "model", "demand", "calibrated", "hours", "runId",
                                                        "netSha256", "dayType")},
                    "nightSignalsOff": r["meta"]["nightSignalsOff"], "engine": {"cacheVersion": r["meta"]["cacheVersion"],
                                                                            "dayStateKey": r["key"]}}
            body = {"meta": meta, **{k: r[k] for k in ("edges", "flow", "speed", "freeSpeed", "kpi")}}
            tmp = target.with_suffix(".tmp")
            tmp.write_text(json.dumps(body, ensure_ascii=False, separators=(",", ":")) + "\n")
            tmp.replace(target)
            print(f"wrote {target} (teleports {r['report']['teleports']['run']})", file=sys.stderr)


def cmd_namespace(args):
    """Engine identity per day type (cache namespace; null without a base): key API caches on it."""
    out = {"cacheVersion": dayrun.CACHE_VERSION}
    for dt in dayrun.DAY_TYPES:
        try:
            out[dt] = dayrun.namespace(dayrun.load_base(args.base_root, dt))
        except dayrun.MissingBase:
            out[dt] = None
    emit(out)


def cmd_run(args):
    if args.spec is not None:
        return cmd_spec(args)
    if args.closed is None or args.window is None:
        sys.exit("run: give --spec FILE, or --closed and --window")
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
    r.add_argument("--spec", help="day-run spec JSON file ('-' = stdin), see apps/sim/CONTRACT.md")
    r.add_argument("--progress", choices=["jsonl"], default="jsonl", help="event format on stdout")
    r.add_argument("--base-root", type=Path, default=WORK, help="directory holding base-<day type>/ snapshots")
    r.add_argument("--cache-dir", type=Path, default=WORK / "cache", help="results and paired controls")
    r.add_argument("--closed", help="prototype: comma-separated SUMO edge ids")
    r.add_argument("--window", nargs=2, type=int, metavar=("FROM", "TO"), help="hours, e.g. 6 10")
    pb = sub.add_parser("publish")
    pb.add_argument("day_types", nargs="*", default=list(dayrun.DAY_TYPES))
    pb.add_argument("--base-root", type=Path, default=WORK)
    pb.add_argument("--cache-dir", type=Path, default=WORK / "cache")
    ns = sub.add_parser("namespace")
    ns.add_argument("--base-root", type=Path, default=WORK)
    n = sub.add_parser("snap")
    n.add_argument("--coords", required=True, help="JSON file ('-' = stdin): {day_type, coords, result_key?, hours?}")
    n.add_argument("--base-root", type=Path, default=WORK)
    n.add_argument("--cache-dir", type=Path, default=WORK / "cache")
    n.add_argument("--geojson", type=Path, default=GEOJSON)
    s = sub.add_parser("serve")
    s.add_argument("--base-dir", type=Path, default=BASE, help="immutable base snapshot")
    s.add_argument("--cache-dir", type=Path, help="results, paired controls and scratch (default: beside base dir)")
    s.add_argument("--port", type=int, default=8765)
    args = ap.parse_args(argv)
    {"base": cmd_base, "run": cmd_run, "snap": cmd_snap, "namespace": cmd_namespace, "publish": cmd_publish, "serve": cmd_serve}[args.cmd](args)


if __name__ == "__main__":
    main()
