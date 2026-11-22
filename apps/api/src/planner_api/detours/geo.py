"""Small-area geometry on a local equirectangular plane (metres); good to centimetres across Olomouc."""

import itertools
import math

M_PER_DEG_LAT = 110_574.0
M_PER_DEG_LON_EQ = 111_320.0
EARTH_R = 6_371_008.8

Coord = tuple[float, float]  # (lon, lat)

COMPASS = ["sever", "severovýchod", "východ", "jihovýchod", "jih", "jihozápad", "západ", "severozápad"]


class Plane:
    """Projects lon/lat to metres around a reference latitude."""

    def __init__(self, lat0: float):
        self.kx = M_PER_DEG_LON_EQ * math.cos(math.radians(lat0))
        self.ky = M_PER_DEG_LAT

    def xy(self, c: Coord) -> tuple[float, float]:
        return c[0] * self.kx, c[1] * self.ky

    def lonlat(self, x: float, y: float) -> Coord:
        return x / self.kx, y / self.ky


def dist(a: Coord, b: Coord) -> float:
    """Haversine metres."""
    la1, la2 = math.radians(a[1]), math.radians(b[1])
    dla, dlo = la2 - la1, math.radians(b[0] - a[0])
    h = math.sin(dla / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin(dlo / 2) ** 2
    return 2 * EARTH_R * math.asin(min(1.0, math.sqrt(h)))


def length(line: list[Coord]) -> float:
    return sum(dist(a, b) for a, b in itertools.pairwise(line))


def bearing(a: Coord, b: Coord) -> float:
    """Initial bearing a → b in degrees, 0 = north, clockwise."""
    la1, la2 = math.radians(a[1]), math.radians(b[1])
    dlo = math.radians(b[0] - a[0])
    y = math.sin(dlo) * math.cos(la2)
    x = math.cos(la1) * math.sin(la2) - math.sin(la1) * math.cos(la2) * math.cos(dlo)
    return math.degrees(math.atan2(y, x)) % 360


def offset(c: Coord, heading: float, metres: float) -> Coord:
    """Point at a straight-line distance from c in the given heading (flat approximation, fine below a few km)."""
    p = Plane(c[1])
    x, y = p.xy(c)
    h = math.radians(heading)
    return p.lonlat(x + metres * math.sin(h), y + metres * math.cos(h))


def compass(heading: float) -> str:
    return COMPASS[int(((heading % 360) + 22.5) // 45) % 8]


def cumulative(line: list[Coord]) -> list[float]:
    out = [0.0]
    for a, b in itertools.pairwise(line):
        out.append(out[-1] + dist(a, b))
    return out


def along(line: list[Coord], cum: list[float], s: float) -> tuple[Coord, float]:
    """Point and heading of travel at distance s along the line (clamped to its ends)."""
    s = max(0.0, min(s, cum[-1]))
    for i in range(1, len(line)):
        if cum[i] >= s and cum[i] > cum[i - 1]:
            t = (s - cum[i - 1]) / (cum[i] - cum[i - 1])
            a, b = line[i - 1], line[i]
            return (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])), bearing(a, b)
    return line[-1], bearing(line[0], line[-1]) if len(line) > 1 else 0.0


def densify(line: list[Coord], step: float = 1.0) -> tuple[list[Coord], list[float]]:
    """Points at most step metres apart, with their distance along the line."""
    pts: list[Coord] = [line[0]]
    ss = [0.0]
    for a, b in itertools.pairwise(line):
        d = dist(a, b)
        n = max(1, math.ceil(d / step))
        for k in range(1, n + 1):
            t = k / n
            pts.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
            ss.append(ss[-1] + d / n)
    return pts, ss


class Near:
    """Distance (m) from points to a set of polylines."""

    def __init__(self, lines: list[list[Coord]]):
        lat0 = lines[0][0][1]
        self.plane = Plane(lat0)
        self.segs = []
        for line in lines:
            xy = [self.plane.xy(c) for c in line]
            self.segs += list(itertools.pairwise(xy))

    def distance(self, c: Coord) -> float:
        px, py = self.plane.xy(c)
        best = math.inf
        for (ax, ay), (bx, by) in self.segs:
            dx, dy = bx - ax, by - ay
            L = dx * dx + dy * dy
            t = 0.0 if L == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L))
            best = min(best, math.hypot(px - ax - t * dx, py - ay - t * dy))
        return best


def runs_within(line: list[Coord], near: Near, tol: float, step: float = 1.0) -> list[tuple[float, float]]:
    """Maximal stretches [s0, s1] (metres along line) that stay within tol of the target lines."""
    pts, ss = densify(line, step)
    out: list[tuple[float, float]] = []
    start = None
    prev = 0.0
    for p, s in zip(pts, ss, strict=True):
        inside = near.distance(p) <= tol
        if inside and start is None:
            start = s
        elif not inside and start is not None:
            out.append((start, prev))
            start = None
        prev = s
    if start is not None:
        out.append((start, ss[-1]))
    return out


def decode_polyline(s: str, precision: int = 6) -> list[Coord]:
    """Google encoded polyline → [(lon, lat)]."""
    coords: list[Coord] = []
    i = lat = lon = 0
    f = 10.0**precision
    while i < len(s):
        vals = []
        for _ in range(2):
            shift = result = 0
            while True:
                b = ord(s[i]) - 63
                i += 1
                result |= (b & 0x1F) << shift
                shift += 5
                if b < 0x20:
                    break
            vals.append(~(result >> 1) if result & 1 else result >> 1)
        lat += vals[0]
        lon += vals[1]
        coords.append((lon / f, lat / f))
    return coords
