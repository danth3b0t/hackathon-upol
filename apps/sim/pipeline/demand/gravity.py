"""Free-flow skims on the SUMO network and the doubly-constrained gravity model.

Impedance: free-flow time of the fastest passenger path (sumolib, edge length / speed limit, junction delays not
counted) from a zone's centroid source edge to the other zone's centroid sink edge, plus access and egress inside the
two zones; the distance skim is the length of that path plus the same access and egress. Access = DETOUR x the
weighted mean straight-line distance of the zone's loading edges from its centroid edge, at ACCESS_KMH (0 for road
gateways). Intrazonal: DISC x DETOUR x that mean (mean distance between two random points of a disc = 1.36 x their
mean distance from its centre).
Deterrence: f(t) = exp(-beta * t), t in minutes, one parameter for every segment that uses it.
"""
import math

from .zones import metres

DETOUR = 1.3
ACCESS_KMH = 30
DISC = 1.36
TOLERANCE = 1e-8  # Furness stops when every row and column sum is within this relative error
MAX_ITERATIONS = 10_000


def centroid_edge(net, zone, which):
    """The zone's loading edge nearest to its centre (gateways: their first edge)."""
    edges = sorted(zone[which])
    if zone["kind"] == "gateway" and zone["type"] == "road":
        return edges[0]
    cx, cy = zone["centre"]
    k = math.cos(math.radians(cy))
    return min(edges, key=lambda e: (((net.edges[e]["mid"][0] - cx) * k) ** 2 + (net.edges[e]["mid"][1] - cy) ** 2,
                                     e))


def spread(net, zone):
    """Weighted mean straight-line metres of the zone's loading edges from its centroid source edge (0 for roads)."""
    if zone["kind"] == "gateway" and zone["type"] == "road":
        return 0.0
    c = net.edges[centroid_edge(net, zone, "sources")]["mid"]
    w = zone["sources"]
    return sum(metres(net.edges[e]["mid"], c) * x for e, x in w.items()) / sum(w.values())


def skims(net, zones):
    """Free-flow minutes and kilometres between zones: (time[i][j], dist[i][j])."""
    src = [net.sumo.getEdge(centroid_edge(net, z, "sources")) for z in zones]
    dst = [net.sumo.getEdge(centroid_edge(net, z, "sinks")) for z in zones]
    n = len(zones)
    time = [[0.0] * n for _ in range(n)]
    dist = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            if i == j:
                continue
            path, cost = net.sumo.getFastestPath(src[i], dst[j], vClass="passenger")
            if path is None:
                raise RuntimeError(f"no passenger path from {zones[i]['id']} to {zones[j]['id']}")
            time[i][j] = cost / 60
            dist[i][j] = sum(e.getLength() for e in path) / 1000
    access = [DETOUR * spread(net, z) / 1000 for z in zones]
    for i in range(n):
        for j in range(n):
            extra = DISC * access[i] if i == j else access[i] + access[j]
            dist[i][j] += extra
            time[i][j] += extra / ACCESS_KMH * 60
    return time, dist


def furness(prod, attr, weight):
    """Doubly-constrained balancing: T[i][j] = a_i b_j w[i][j] with row sums prod and column sums attr (attr is
    rescaled to the production total). Raises if the allowed cells cannot carry the totals."""
    n, m = len(prod), len(attr)
    total_p, total_a = sum(prod), sum(attr)
    if total_p <= 0:
        return [[0.0] * m for _ in range(n)], 0
    if total_a <= 0:
        raise ValueError("productions without attractions")
    attr = [a * total_p / total_a for a in attr]
    for i in range(n):
        if prod[i] > 0 and not any(weight[i][j] > 0 and attr[j] > 0 for j in range(m)):
            raise ValueError(f"row {i} has productions but no allowed destination")
    for j in range(m):
        if attr[j] > 0 and not any(weight[i][j] > 0 and prod[i] > 0 for i in range(n)):
            raise ValueError(f"column {j} has attractions but no allowed origin")
    b = [1.0] * m
    for it in range(1, MAX_ITERATIONS + 1):
        a = []
        for i in range(n):
            s = sum(weight[i][j] * b[j] for j in range(m))
            a.append(prod[i] / s if s > 0 else 0.0)
        b = []
        for j in range(m):
            s = sum(weight[i][j] * a[i] for i in range(n))
            b.append(attr[j] / s if s > 0 else 0.0)
        t = [[a[i] * b[j] * weight[i][j] for j in range(m)] for i in range(n)]
        rows = max((abs(sum(t[i]) - prod[i]) / prod[i] for i in range(n) if prod[i] > 0), default=0.0)
        if rows < TOLERANCE:
            return t, it
    raise ValueError(f"Furness did not converge in {MAX_ITERATIONS} iterations (row error {rows:.2e}); "
                     "the totals cannot be met on the allowed cells")


def mean_distance(matrices, dist):
    trips = sum(v for t in matrices for row in t for v in row)
    return sum(v * dist[i][j] for t in matrices for i, row in enumerate(t) for j, v in enumerate(row)) / trips


def calibrate_beta(target_km, build, dist, lo=1e-3, hi=1.0, steps=40):
    """Bisection on beta so that the trips of build(beta) (a list of matrices) have mean distance target_km.
    The mean falls as beta grows; a target outside [mean(hi), mean(lo)] takes the nearer end."""
    m_lo, m_hi = mean_distance(build(lo), dist), mean_distance(build(hi), dist)
    if target_km >= m_lo:
        return lo, m_lo
    if target_km <= m_hi:
        return hi, m_hi
    for _ in range(steps):
        mid = math.sqrt(lo * hi)
        if mean_distance(build(mid), dist) > target_km:
            lo = mid
        else:
            hi = mid
    beta = math.sqrt(lo * hi)
    return beta, mean_distance(build(beta), dist)
