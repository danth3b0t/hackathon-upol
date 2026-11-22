from planner_api.detours import edges
from planner_api.detours.closure import key, stretches
from planner_api.detours.geo import Near, densify


def test_tylova_edges_give_exact_osm_geometry(closures):
    ps = edges.pieces(["1418919602#3", "1354186687", "23344208"])
    assert all(p.oneway and p.name == "Tylova" for p in ps)
    # the SUMO edge 1418919602#3 is only the last 7 m of the way; the rest must be OSM nodes on the spec geometry
    near = Near([list(p.coords) for p in closures["tylova"]])
    assert all(near.distance(c) < 0.2 for p in ps for c in p.coords)


def test_both_directions_of_a_two_way_block_merge(closures):
    # Dobnerova: 305008523#1 runs junction → west; its reverse is named after another way (-1443461919)
    ps = edges.pieces(["305008523#1", "-1443461919"])
    (st,) = stretches(ps)
    assert not st.oneway
    pts, _ = densify(st.line, 2)
    near = Near([list(p.coords) for p in closures["dobnerova"]])
    assert sum(near.distance(c) < 0.2 for c in pts) >= 25  # covers the 58 m middle block


def test_reverse_edge_is_reversed_geometry():
    a, b = edges.geometry("4645682"), edges.geometry("-1443463809")
    assert a == b[::-1]
    assert key(edges.pieces(["4645682"])) == key(edges.pieces(["-1443463809"]))
