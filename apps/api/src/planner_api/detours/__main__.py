"""Fill the detour cache without the UI.

  python -m planner_api.detours fill closures.json [--recompute]
      closures.json: [{"name", "edges": [...]} | {"name", "closure": {...}}]
  python -m planner_api.detours fill --edges 23344208,1354186687
  python -m planner_api.detours fill --seed                         # the API's demo closures (planner_api.seed)
  python -m planner_api.detours key --edges ...

Valhalla calls go through the same cross-process gate (file lock + shared last-call time) as the API server, so running
this next to the server keeps the public server's ≤ 1 request/s limit.
"""

import argparse
import json
import logging
import sys
from pathlib import Path

from . import cache, edges
from .closure import key, parse
from .method import compute
from .valhalla import Valhalla


def _items(args) -> list[dict]:
    if args.seed:
        from ..seed import CLOSURES

        return [{"name": c["title"], "edges": c["edges"]} for c in CLOSURES]
    if args.edges:
        return [{"name": ",".join(args.edges), "edges": args.edges}]
    return json.loads(Path(args.file).read_text())


def _pieces(item: dict):
    return edges.pieces(item["edges"]) if "edges" in item else parse(item)


def main(argv=None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    ap = argparse.ArgumentParser(prog="python -m planner_api.detours")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("fill", "key"):
        p = sub.add_parser(name)
        p.add_argument("file", nargs="?")
        p.add_argument("--edges", type=lambda s: [e for e in s.split(",") if e])
        p.add_argument("--seed", action="store_true", help="the API's seeded demo closures")
        if name == "fill":
            p.add_argument("--recompute", action="store_true")
    args = ap.parse_args(argv)
    if not args.file and not args.edges and not args.seed:
        ap.error("give a closures file, --edges or --seed")
    router = Valhalla() if args.cmd == "fill" else None
    failed = 0
    for item in _items(args):
        pieces = _pieces(item)
        k = key(pieces)
        if args.cmd == "key":
            print(k, item.get("name", ""))
            continue
        if not args.recompute and cache.get(k):
            print(f"{k} {item.get('name', '')}: cached")
            continue
        assert router is not None
        res = compute(pieces, router)
        stored = cache.put(res)
        failed += not stored
        summary = "; ".join(
            f"{lg['direction']} "
            + " ".join(
                f"{c}={r['status']}" + (f"(+{r['deltaKm']} km)" if r["status"] == "ok" else "")
                for c, r in lg["results"].items()
            )
            for lg in res["legs"]
        )
        print(f"{k} {item.get('name', '')}: {'stored' if stored else 'NOT stored (error)'} · {summary}", flush=True)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
