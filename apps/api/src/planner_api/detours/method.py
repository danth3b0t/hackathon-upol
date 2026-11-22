"""Detour method (spec §5): through-route on the open road, detour ends 80/150/300 m outside the used run, detour with
4 × 4 m exclusion squares, baseline without them, leak check."""

import itertools
import logging
import math
from datetime import UTC, datetime
from typing import Any

from . import config
from .closure import PROFILE_VERSION, Piece, Stretch, key, normalise, stretches
from .geo import Coord, Near, along, bearing, compass, cumulative, decode_polyline, length, offset, runs_within
from .valhalla import NoRoute, RouterError, Valhalla

log = logging.getLogger(__name__)

CATEGORIES = ("car", "truck", "mhd")
APPROACH_M = 300.0
NEAR_M = 5.0
MIN_RUN_SHARE = 0.7
END_OFFSETS_M = (80.0, 150.0, 300.0)
HEADING_TOL = 45
LEAK_END_ALLOWANCE_M = 8.0
LEAK_WARN_M = 15.0


def _square(line: list[Coord], cum: list[float], s: float, half: float) -> list[list[float]]:
    (lon, lat), _ = along(line, cum, s)
    dlat = half / 110_574.0
    dlon = half / (111_320.0 * math.cos(math.radians(lat)))
    ring = [
        (lon - dlon, lat - dlat),
        (lon + dlon, lat - dlat),
        (lon + dlon, lat + dlat),
        (lon - dlon, lat + dlat),
        (lon - dlon, lat - dlat),
    ]
    return [[round(x, 7), round(y, 7)] for x, y in ring]


def exclusion_squares(pieces: list[Piece], budget: int | None = None) -> list[list[list[float]]]:
    """4 × 4 m squares (half-side min(2 m, len/4)) within the server's polygon budget, in priority order:

    1. spec squares, one per ~50 m at (k+0.5)/n (sampled evenly if there are more than the budget);
    2. one in the first and last vertex-to-vertex segment of each piece without one: Valhalla splits graph edges at
       every OSM node, and a driveway node 11 m into Dobnerova left a stub open for a U-turn;
    3. one in every other uncovered segment, longest first.
    """
    budget = config.EXCLUDE_MAX_SQUARES if budget is None else budget
    spec: list[tuple[int, float, float]] = []  # (piece, s, half)
    ends: list[tuple[int, float, float]] = []
    rest: list[tuple[float, int, float, float]] = []
    lines = [list(p.coords) for p in pieces]
    cums = [cumulative(line) for line in lines]
    for i, cum in enumerate(cums):
        total = cum[-1]
        n = max(1, math.floor(total / 50))
        mine = [total * (k + 0.5) / n for k in range(n)]
        spec += [(i, s, min(2.0, total / 4)) for s in mine]
        segs = [(a, b) for a, b in itertools.pairwise(cum) if b > a and not any(a <= s <= b for s in mine)]
        for a, b in segs:
            item = (i, (a + b) / 2, min(2.0, (b - a) / 4))
            if a == 0 or b == total:
                ends.append(item)
            else:
                rest.append((b - a, *item))
    if len(spec) > budget:
        spec = [spec[round(k * (len(spec) - 1) / max(budget - 1, 1))] for k in range(budget)]
    chosen = spec + ends + [r[1:] for r in sorted(rest, reverse=True)]
    return [_square(lines[i], cums[i], s, half) for i, s, half in chosen[:budget]]


def _loc(c: Coord, heading: float | None = None, kind: str = "break") -> dict:
    out: dict = {"lon": round(c[0], 6), "lat": round(c[1], 6), "type": kind}
    if heading is not None:
        out["heading"] = round(heading) % 360
        out["heading_tolerance"] = HEADING_TOL
    return out


def _shape(trip: dict) -> list[Coord]:
    pts: list[Coord] = []
    for leg in trip["legs"]:
        s = decode_polyline(leg["shape"])
        pts += s if not pts else s[1:]
    return pts


def _via(trip: dict, closed_names: set[str]) -> list[str]:
    out: list[str] = []
    for leg in trip["legs"]:
        for m in leg.get("maneuvers", []):
            for name in m.get("street_names", [])[:1]:
                if name not in closed_names and name not in out:
                    out.append(name)
    return out


def _summary(trip: dict) -> tuple[float, float]:
    return float(trip["summary"]["length"]), float(trip["summary"]["time"]) / 60


def trimmed(pieces: list[Piece], end_m: float = LEAK_END_ALLOWANCE_M) -> list[list[Coord]]:
    """Each piece without end_m at both ends (junctions where crossing traffic legitimately touches the closure)."""
    out = []
    for p in pieces:
        line = list(p.coords)
        cum = cumulative(line)
        if cum[-1] <= 2 * end_m:
            continue
        a, _ = along(line, cum, end_m)
        b, _ = along(line, cum, cum[-1] - end_m)
        inner = [c for c, s in zip(line, cum, strict=True) if end_m < s < cum[-1] - end_m]
        out.append([a, *inner, b])
    return out


def leak_m(route: list[Coord], near: Near | None) -> float:
    """Metres of route within 5 m of the closure's interior (pieces trimmed by 8 m at each end)."""
    if near is None:
        return 0.0
    return sum(s1 - s0 for s0, s1 in runs_within(route, near, NEAR_M))


class Directed:
    """One drivable direction of a stretch."""

    def __init__(self, line: list[Coord], stretch: Stretch, all_pieces: list[Piece]):
        self.line = line
        self.stretch = stretch
        self.len = length(line)
        self.near_line = Near([line])
        self.near_all = Near([list(p.coords) for p in all_pieces])
        inner = trimmed(all_pieces)
        self.near_closure = Near(inner) if inner else None


def category(router: Valhalla, d: Directed, cat: str, polys: list, closed_names: set[str]) -> tuple[dict, dict | None]:
    """(result, {from, to}) for one direction and category."""
    line = d.line
    cum = cumulative(line)
    h0 = bearing(line[0], line[1])
    h1 = bearing(line[-2], line[-1])
    mid, hmid = along(line, cum, cum[-1] / 2)
    locs = [
        _loc(offset(line[0], h0 + 180, APPROACH_M)),
        _loc(mid, hmid, "through"),
        _loc(offset(line[-1], h1, APPROACH_M)),
    ]
    try:
        through = router.route(locs, cat)
    except NoRoute:
        return {"status": "not-allowed"}, None
    except RouterError as e:
        return {"status": "error", "message": str(e)}, None
    route = _shape(through)
    runs = runs_within(route, d.near_line, NEAR_M)
    s0, s1 = max(runs, key=lambda r: r[1] - r[0]) if runs else (0.0, 0.0)
    if s1 - s0 < MIN_RUN_SHARE * d.len:
        return {"status": "not-allowed"}, None
    # widen to the whole contiguous closed section, so the detour ends are not on another closed piece
    for r0, r1 in runs_within(route, d.near_all, NEAR_M):
        if r0 <= s1 and r1 >= s0:
            s0, s1 = min(s0, r0), max(s1, r1)
    rcum = cumulative(route)
    for out_m in END_OFFSETS_M:
        a, ha = along(route, rcum, s0 - out_m)
        b, hb = along(route, rcum, s1 + out_m)
        ends = [_loc(a, ha), _loc(b, hb)]
        try:
            detour = router.route(ends, cat, polys)
        except NoRoute:
            continue
        except RouterError as e:
            return {"status": "error", "message": str(e)}, None
        dshape = _shape(detour)
        leak = leak_m(dshape, d.near_closure)
        if leak > LEAK_WARN_M:
            # Valhalla does not apply exclusions to the edge a location snaps to; move the ends further out
            log.warning(
                "detour leak %.0f m along the closure (%s, %s, ends %d m out)",
                leak,
                cat,
                d.stretch.pieces[0].name,
                out_m,
            )
            continue
        try:
            base = router.route(ends, cat)
        except (NoRoute, RouterError) as e:
            return {"status": "error", "message": f"výchozí trasa: {e}"}, None
        dkm, dmin = _summary(detour)
        bkm, bmin = _summary(base)
        result = {
            "status": "ok",
            "detour": {
                "km": round(dkm, 2),
                "min": round(dmin, 1),
                "via": _via(detour, closed_names),
                "coords": [[round(x, 6), round(y, 6)] for x, y in dshape],
                "leakM": round(leak),
            },
            "baseline": {"km": round(bkm, 2), "min": round(bmin, 1)},
            "deltaKm": round(dkm - bkm, 2),
            "deltaMin": round(dmin - bmin, 1),
        }
        ends_out = {
            "from": {"lon": ends[0]["lon"], "lat": ends[0]["lat"], "heading": ends[0]["heading"]},
            "to": {"lon": ends[1]["lon"], "lat": ends[1]["lat"], "heading": ends[1]["heading"]},
        }
        return result, ends_out
    return {"status": "cut-off"}, None


def compute(pieces: list[Piece], router: Valhalla, progress=None) -> dict:
    """Full result (spec §4 output). progress(done_calls) is called after each category."""
    polys = exclusion_squares(normalise(pieces))
    closed_names = {p.name for p in pieces if p.name}
    legs = []
    for st in stretches(pieces):
        lines = [st.line] if st.oneway else [st.line, st.line[::-1]]
        dlegs: list[dict[str, Any]] = []
        for line in lines:
            d = Directed(line, st, pieces)
            results, ends = {}, None
            for cat in CATEGORIES:
                res, e = category(router, d, cat, polys, closed_names)
                results[cat] = res
                ends = ends or e
                if progress:
                    progress()
            names = [p.name for p in st.pieces if p.name]
            leg = {
                "road": names[0] if names else "",
                "direction": compass(bearing(line[0], line[-1])),
                "closedLen": round(d.len),
            }
            if ends:
                leg |= ends
            leg["results"] = results
            dlegs.append(leg)
        usable = [lg for lg in dlegs if any(r["status"] != "not-allowed" for r in lg["results"].values())]
        legs += usable if usable else dlegs
    return {
        "key": key(pieces),
        "cached": False,
        "computedAt": datetime.now(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "profileVersion": PROFILE_VERSION,
        "legs": legs,
        "attribution": config.ATTRIBUTION,
    }


def has_error(result: dict) -> bool:
    return any(r["status"] == "error" for leg in result["legs"] for r in leg["results"].values())
