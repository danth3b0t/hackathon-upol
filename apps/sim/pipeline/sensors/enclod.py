"""EnCLOD magnetometer profiles (points, no published direction) -> the directed edges of the counted road.

A profile counts both directions when the archive has traffic in VJEZD and in VYJEZD, else one direction. A
magnetometer lies in a lane, so a profile more than ON_ROAD_M from every passenger edge sits off the modelled
carriageway: the car parks and service roads of truth-data-audit.md (the network has no service roads) are 11-25 m
from the nearest street, while the farthest street profile (Fugnerova) is 9 m. Profiles are named after their
street, so unnamed edges (slip lanes, links) only count when no named edge is in reach: Kafkova lies 1.5 m from an
unnamed bypass chain and 9 m from the named carriageway.
"""
from .net import angle_diff

ON_ROAD_M = 10.0  # up to two lanes per direction (~5.5 m from the centreline) plus ~4 m position error
ONE_WAY_SHARE = 0.05  # a direction with < 5 % of the traffic counts as absent
OPPOSITE_MAX_DEG = 45  # dual carriageways and flared roundabout arms are not exactly antiparallel


def directions(v_in, v_out):
    """'two-way' or 'one-way' from the archived totals of |VJEZD| and |VYJEZD|."""
    return "one-way" if min(v_in, v_out) < ONE_WAY_SHARE * max(v_in, v_out, 1) else "two-way"


def match_profile(net, x, y, mode):
    """{edges, snap, reason}: reason is None when matched."""
    near = net.near(x, y, ON_ROAD_M)
    if not near:
        found = net.near(x, y, 100)
        where = (f"nejbližší ulice v síti ({net.edges[found[0].edge]['name'] or 'bez názvu'}) je {found[0].dist:.0f} m"
                 if found else "do 100 m není žádná ulice v síti")
        return {"edges": [], "snap": None, "reason": f"Profil leží mimo vozovku modelované sítě: {where} (limit "
                f"{ON_ROAD_M:.0f} m). Pravděpodobně parkoviště nebo obslužná komunikace, které síť neobsahuje."}
    named = [s for s in near if net.edges[s.edge]["name"]]
    near = named or near
    first = near[0]
    if mode == "one-way":
        same_road = [s for s in near if angle_diff(s.heading, first.heading + 180) < OPPOSITE_MAX_DEG]
        if net.opposite(first.edge) or same_road:
            return {"edges": [], "snap": first, "reason": "Profil počítá jen jeden směr, ale ulice v síti je "
                    "obousměrná; ze sčítače nelze určit, který směr měří."}
        return {"edges": [first.edge], "snap": first, "reason": None}
    head, tail = net.edges[first.edge]["from"], net.edges[first.edge]["to"]
    opposite = net.opposite(first.edge) or [  # an edge chained head-to-tail is the same carriageway bending back
        s.edge for s in near if angle_diff(s.heading, first.heading + 180) < OPPOSITE_MAX_DEG
        and net.edges[s.edge]["from"] != tail and net.edges[s.edge]["to"] != head]
    if not opposite:
        return {"edges": [], "snap": first, "reason": "Profil počítá oba směry, ale v síti je v jeho místě jen "
                f"jednosměrná hrana {first.edge}; protisměr do {ON_ROAD_M:.0f} m chybí."}
    return {"edges": [first.edge, opposite[0]], "snap": first, "reason": None}
