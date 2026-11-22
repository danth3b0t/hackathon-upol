"""Closure input: validation, the shared cache key (spec §4) and chaining pieces into stretches (spec §5.1)."""

import hashlib
import math
from dataclasses import dataclass

from .geo import Coord, along, cumulative, dist, length

PROFILE_VERSION = 3
MAX_PIECES = 200
MAX_COORDS = 5000
MAX_STRETCHES = 8


@dataclass(frozen=True)
class Piece:
    coords: tuple[Coord, ...]  # travel direction when oneway
    name: str | None = None
    oneway: bool = False


@dataclass
class Stretch:
    line: list[Coord]
    pieces: list[Piece]
    oneway: bool  # True: drive only along line; False: both directions


class InvalidClosure(ValueError):
    pass


def _r6(c: Coord) -> Coord:
    return (round(c[0], 6), round(c[1], 6))


def parse(body: object) -> list[Piece]:
    """Validate {"closure": {"segments": [{coords, name?, oneway?}]}} (or the inner closure object)."""
    if not isinstance(body, dict):
        raise InvalidClosure("tělo požadavku musí být objekt")
    closure = body.get("closure", body)
    segs = closure.get("segments") if isinstance(closure, dict) else None
    if not isinstance(segs, list) or not segs:
        raise InvalidClosure("closure.segments musí být neprázdný seznam")
    if len(segs) > MAX_PIECES:
        raise InvalidClosure(f"nejvýše {MAX_PIECES} úseků")
    pieces, total = [], 0
    for i, s in enumerate(segs):
        coords = s.get("coords") if isinstance(s, dict) else None
        if not isinstance(coords, list) or len(coords) < 2:
            raise InvalidClosure(f"úsek {i}: coords musí mít alespoň 2 body")
        total += len(coords)
        if total > MAX_COORDS:
            raise InvalidClosure(f"nejvýše {MAX_COORDS} bodů")
        pts = []
        for c in coords:
            if (
                not isinstance(c, list | tuple)
                or len(c) != 2
                or not all(isinstance(v, int | float) and not isinstance(v, bool) and math.isfinite(v) for v in c)
            ):
                raise InvalidClosure(f"úsek {i}: body musí být páry [lon, lat]")
            if not (-180 <= c[0] <= 180 and -90 <= c[1] <= 90):
                raise InvalidClosure(f"úsek {i}: souřadnice mimo rozsah")
            pts.append(_r6((float(c[0]), float(c[1]))))
        name, oneway = s.get("name"), s.get("oneway", False)
        if name is not None and not isinstance(name, str):
            raise InvalidClosure(f"úsek {i}: name musí být text")
        if not isinstance(oneway, bool):
            raise InvalidClosure(f"úsek {i}: oneway musí být true/false")
        if len(set(pts)) < 2:
            raise InvalidClosure(f"úsek {i}: body se nesmí všechny shodovat")
        pieces.append(Piece(tuple(pts), name, oneway))
    return pieces


def _fmt(coords) -> str:
    return ";".join(f"{lon:.6f},{lat:.6f}" for lon, lat in coords)


def key(pieces: list[Piece], profile_version: int = PROFILE_VERSION) -> str:
    canon = sorted({min(_fmt(p.coords), _fmt(p.coords[::-1])) for p in pieces})
    raw = f"v{profile_version}|" + "|".join(canon)
    return hashlib.sha256(raw.encode()).hexdigest()[:16]


def _same_road(a: Piece, b: Piece) -> bool:
    """Same end points (either order), length within 10 % and midpoints within 5 m: one road, maybe other direction.
    Opposite SUMO edges can map to slightly different OSM node lists, so exact equality is too strict."""
    if {a.coords[0], a.coords[-1]} != {b.coords[0], b.coords[-1]}:
        return False
    la, lb = length(list(a.coords)), length(list(b.coords))
    if abs(la - lb) > 0.1 * max(la, lb):
        return False
    ca, cb = cumulative(list(a.coords)), cumulative(list(b.coords))
    return dist(along(list(a.coords), ca, la / 2)[0], along(list(b.coords), cb, lb / 2)[0]) <= 5


def normalise(pieces: list[Piece]) -> list[Piece]:
    """Drop duplicate pieces; a piece sent in both directions (directed copies) becomes one two-way piece."""
    out: list[Piece] = []
    for p in pieces:
        i = next((i for i, q in enumerate(out) if _same_road(p, q)), None)
        if i is None:
            out.append(p)
            continue
        q = out[i]
        if q.oneway and (not p.oneway or p.coords[0] != q.coords[0]):
            out[i] = Piece(q.coords, q.name or p.name, False)
    return out


def stretches(pieces: list[Piece]) -> list[Stretch]:
    """Chain pieces sharing end points into lines. A node joins two pieces only when exactly two pieces meet there
    (and, if both are one-way, one arrives and one leaves); a stretch is one-way only if all its pieces are."""
    pieces = normalise(pieces)
    ends: dict[Coord, list[int]] = {}
    for i, p in enumerate(pieces):
        for c in (p.coords[0], p.coords[-1]):
            ends.setdefault(c, []).append(i)

    def through(node: Coord) -> bool:
        ids = ends[node]
        if len(ids) != 2 or ids[0] == ids[1]:
            return False
        a, b = pieces[ids[0]], pieces[ids[1]]
        if a.oneway and b.oneway:
            return (a.coords[-1] == node) != (b.coords[-1] == node)
        return True

    used = [False] * len(pieces)
    out: list[Stretch] = []

    def walk(i: int, forward: bool) -> Stretch:
        line: list[Coord] = []
        members: list[Piece] = []
        while True:
            used[i] = True
            p = pieces[i]
            cs = list(p.coords if forward else p.coords[::-1])
            line += cs if not line else cs[1:]
            members.append(p)
            tail = line[-1]
            if not through(tail):
                break
            nxt = next(j for j in ends[tail] if j != i)
            if used[nxt]:
                break
            i, forward = nxt, pieces[nxt].coords[0] == tail
        return Stretch(line, members, all(m.oneway for m in members))

    # start from pieces whose start is not a pass-through node, then whatever is left (cycles)
    for i, p in enumerate(pieces):
        if used[i]:
            continue
        if not through(p.coords[0]):
            out.append(walk(i, True))
        elif not p.oneway and not through(p.coords[-1]):
            out.append(walk(i, False))
    for i in range(len(pieces)):
        if not used[i]:
            out.append(walk(i, True))
    if len(out) > MAX_STRETCHES:
        raise InvalidClosure(f"nejvýše {MAX_STRETCHES} souvislých úseků")
    return out
