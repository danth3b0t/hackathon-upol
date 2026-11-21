"""Workstream F demand prior on tiny fixtures. Offline; netconvert runs once.

fixtures/demand/tiny.osm.xml: a 3x3 two-way residential grid (ways 1-6, 200 m spacing), a tram track across it (7), a
one-way motorway pair entering from the west (8 in, 9 out), a tertiary road (10) and a residential street (11) leaving
eastwards, a one-way residential dead end (12) that can be entered but not left, and a two-way primary stub (13) inside
the zone.
"""
import json
from datetime import date, timedelta
from pathlib import Path

import pytest

from demand import model, profile, sources
from demand.gravity import furness
from demand.zones import Net, loading_edges, road_gateways
from network import build
from network.audit import inside

FIX = Path(__file__).resolve().parent / "fixtures" / "demand"
# zone: x -150..250 m, y -50..450 m around the grid origin (17.25, 49.59): columns x = 0 and 200, row stubs 0..200
ZONE = [[(17.2479214, 49.5895508), (17.2534644, 49.5895508), (17.2534644, 49.5940424), (17.2479214, 49.5940424),
         (17.2479214, 49.5895508)]]
BBOX = (49.5855084, 17.2361426, 49.5980848, 17.2638574)  # x -1000..1000 m, y -500..900 m


@pytest.fixture(scope="module")
def net(tmp_path_factory):
    d = tmp_path_factory.mktemp("demand-net")
    (d / "no-patches").mkdir()
    build.build(FIX / "tiny.osm.xml", d / "net", patch_dir=d / "no-patches")
    return Net(d / "net")


def way(edge):
    return edge.lstrip("-").split("#")[0]


def test_zone_edges_are_passenger_loading_edges_inside_the_zone(net):
    edges = loading_edges(net.edges, net.main, polygon=ZONE)
    # 2 directions x (3 row stubs 0..200 m + 2 columns x 2 blocks); not the tram (7), the motorway (8, 9), the
    # primary stub (13), the dead end (12, outside the strongly connected network) or anything east of x = 250 m
    assert len(edges) == 14
    assert {way(e) for e in edges} == {"1", "2", "3", "4", "5"}
    for e, w in edges.items():
        a = net.edges[e]
        assert a["passenger"] and e in net.main and inside(a["mid"], ZONE)
        assert w == round(a["length"], 2)
    assert {"7", "8", "9", "12"} <= {way(e) for e in net.edges}  # they exist, so their absence above means something
    assert {"-13", "13"} <= net.main


def test_gateways_one_per_major_road_leaving_the_extract(net):
    gateways, skipped = road_gateways(net, BBOX, (17.25, 49.59))
    assert skipped == []
    # the residential street 11 also leaves the extract but is no gateway, the primary stub 13 ends inside it; the
    # two carriageways are one road
    assert [(g["cls"], sorted(map(way, g["sources"])), sorted(map(way, g["sinks"]))) for g in gateways] == [
        ("tertiary", ["10"], ["10"]), ("motorway", ["8"], ["9"])]


def test_furness_meets_productions_and_attractions():
    prod, attr = [100.0, 50.0, 0.0], [30.0, 60.0, 90.0]  # attractions are rescaled to the 150 produced
    weight = [[0.0, 1.0, 0.5], [2.0, 0.0, 1.0], [1.0, 1.0, 1.0]]
    t, _ = furness(prod, attr, weight)
    for i, p in enumerate(prod):
        assert sum(t[i]) == pytest.approx(p, rel=1e-6)
    for j, a in enumerate([25.0, 50.0, 75.0]):
        assert sum(row[j] for row in t) == pytest.approx(a, rel=1e-6)
    assert t[0][0] == t[1][1] == 0.0


def test_furness_refuses_totals_the_allowed_cells_cannot_carry():
    with pytest.raises(ValueError, match="no allowed destination"):
        furness([10.0, 5.0], [7.0, 8.0], [[0.0, 0.0], [1.0, 1.0]])
    with pytest.raises(ValueError, match="did not converge"):  # row 0 may only go to column 1, which wants less
        furness([10.0, 5.0], [12.0, 3.0], [[0.0, 1.0], [1.0, 1.0]])


ZONES = [{"id": "a", "sources": {"e1": 1.0, "e2": 3.0}, "sinks": {"e1": 1.0, "e2": 3.0}},
         {"id": "b", "sources": {"e3": 1.0}, "sinks": {"e3": 1.0}},
         {"id": "g", "sources": {"in": 1.0}, "sinks": {"out": 1.0}}]


def test_departures_sum_to_the_daily_total_hour_by_hour():
    hourly = [{} for _ in range(24)]
    hourly[0] = {("a", "b"): 0.6, ("a", "g"): 0.6}  # 1.2
    hourly[7] = {("g", "a"): 0.9}  # 0.9
    hourly[23] = {("b", "a"): 2.5}  # 2.5; day 4.6 -> 5
    od = model.integer_od(hourly)
    assert [sum(h.values()) for h in od] == [1] + [0] * 6 + [1] + [0] * 15 + [3]
    assert od[0] == {("a", "b"): 1}  # equal remainders: first cell in order
    rows = model.trips(od, ZONES, seed=1)
    assert len(rows) == 5
    assert sorted(int(depart // 3600) for depart, *_ in rows) == [0, 7, 23, 23, 23]
    assert all(0 <= depart < 24 * 3600 for depart, *_ in rows)
    assert [r[0] for r in rows] == sorted(r[0] for r in rows)


def test_rerun_is_byte_identical(tmp_path):
    od = model.integer_od([{("a", "b"): 3.0, ("g", "a"): 2.0, ("a", "a"): 4.0} for _ in range(24)])
    out = []
    for run in ("one", "two"):
        model.write_trips(model.trips(od, ZONES, seed=42), tmp_path / f"{run}.trips.xml")
        model.write_taz(ZONES, tmp_path / f"{run}.taz.xml")
        out.append((tmp_path / f"{run}.trips.xml").read_bytes() + (tmp_path / f"{run}.taz.xml").read_bytes())
    assert out[0] == out[1]
    assert b'fromTaz="a" toTaz="a"' in out[0] and b'from="e1" to="e1"' not in out[0]  # intrazonal, distinct edges


def weekdays(n, start=date(2026, 4, 13)):
    d, out = start, []
    while len(out) < n:
        if profile.ordinary_weekday(d):
            out.append(d)
        d += timedelta(days=1)
    return out


def test_held_out_sensors_never_reach_the_profile():
    days = weekdays(profile.MIN_DAYS)
    rows = []
    for d in days:
        for h in range(24):
            rows.append(("enclod:A", "enclod:A", d, h, 10 if h == 8 else 0))  # open profile: all at 08
            rows.append(("enclod:B", "enclod:B", d, h, 99 if h == 3 else 0))  # held out
            rows.append(("invipo:c:1", "invipo:c", d, h, 50 if h == 17 else 0))  # open detector of controller c
            rows.append(("invipo:c:2", "invipo:c", d, h, 500 if h == 2 else 0))  # held-out detector of c
    shares, n_days, dropped = profile.sensor_shares(rows, {"enclod:B", "invipo:c:2"})
    assert dropped == ["enclod:B", "invipo:c:2"]
    assert sorted(shares) == ["enclod:A", "invipo:c"] and n_days == {"enclod:A": 10, "invipo:c": 10}
    assert shares["invipo:c"][17] == 1.0 and shares["invipo:c"][2] == 0.0
    combined = profile.combine(shares)
    assert combined[8] == combined[17] == 0.5 and combined[2] == combined[3] == 0.0


@pytest.mark.parametrize("d, ordinary", [
    (date(2026, 4, 3), False),  # Good Friday (Easter Sunday 5 Apr 2026)
    (date(2026, 4, 6), False),  # Easter Monday
    (date(2026, 4, 7), True),
    (date(2026, 11, 17), False),  # public holiday
    (date(2025, 12, 29), False),  # Christmas break
    (date(2026, 1, 2), True),
    (date(2026, 11, 21), False),  # Saturday
])
def test_ordinary_weekday(d, ordinary):
    assert profile.ordinary_weekday(d) is ordinary


def test_pinned_input_that_differs_from_the_lock_is_refused(tmp_path, monkeypatch):
    monkeypatch.setattr(sources, "INPUTS", tmp_path)
    monkeypatch.setattr(sources, "LOCK", tmp_path / "lock.json")
    (tmp_path / "microzones.geojson").write_text('{"features": []}')
    (tmp_path / "lock.json").write_text(json.dumps({"files": {"microzones.geojson": {"sha256": "0" * 64}}}))
    with pytest.raises(RuntimeError, match="does not match"):
        sources.pinned(offline=True)
