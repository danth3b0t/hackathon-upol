"""Sensor and controller matching on a tiny synthetic network (fixtures/sensors, built by netconvert). Offline.

The network: a two-way street W-C-E (edges wc/cw, ce/ec) through the signalised junction C, arms nc/cn to the north
and sc/cs to the south, and a one-way street ab 390 m north of it.
"""
import math
from pathlib import Path

import pytest

from bottleneck import BIN, run
from sensors import enclod, invipo, lines
from sensors.__main__ import conflicts, holdout_check, resolve_conflicts
from sensors.net import Net

FIX = Path(__file__).resolve().parent / "fixtures" / "sensors"
M_LAT = 1 / 111_320  # degrees of latitude per metre
M_LON = M_LAT / math.cos(math.radians(49.59))
C = (17.2530, 49.5900)


@pytest.fixture(scope="module")
def net(tmp_path_factory):
    d = tmp_path_factory.mktemp("net")
    run([BIN / "netconvert", "--node-files", FIX / "tiny.nod.xml", "--edge-files", FIX / "tiny.edg.xml",
         "--proj.utm", "-o", "net.net.xml"], d)
    run([BIN / "netconvert", "-s", "net.net.xml", "--plain-output-prefix", "geo", "--proj.plain-geo"], d)
    return Net.load(d)


@pytest.mark.parametrize("lon, lat, v_in, v_out, edges", [
    (17.2530, 49.5935 + 2 * M_LAT, 0, 900, {"ab"}),  # one-way counter on the one-way street
    (17.2515, 49.5900 + 2 * M_LAT, 500, 480, {"wc", "cw"}),  # two-way counter: both directions
    (17.2515, 49.5900 + 2 * M_LAT, 1000, 49, None),  # < 5 % back: one-way counter on a two-way street
    (17.2515, 49.5900 + 2 * M_LAT, 1000, 50, {"wc", "cw"}),  # 5 % back is a second direction
    (17.2530, 49.5935 + 2 * M_LAT, 500, 480, None),  # two-way counter, one-way street
])
def test_profile_gets_the_directions_its_counts_show(net, lon, lat, v_in, v_out, edges):
    m = enclod.match_profile(net, *net.xy(lon, lat), enclod.directions(v_in, v_out))
    if edges is None:
        assert m["edges"] == [] and m["reason"]
    else:
        assert set(m["edges"]) == edges and len(m["edges"]) == len(edges) and m["reason"] is None


def test_profile_200_m_from_any_road_is_rejected_with_a_reason(net):
    m = enclod.match_profile(net, *net.xy(C[0], 49.5885 - 200 * M_LAT), "two-way")
    assert m["edges"] == [] and m["snap"] is None
    assert "mimo vozovku" in m["reason"]


def test_profile_prefers_the_named_street_and_never_pairs_a_chain_as_opposite():
    """A named one-way street 8 m south of the profile and a closer unnamed chain u1 -> u2 that bends back on itself
    (the Kafkova case): the chain is not the cross-section, and the one-way street cannot hold a two-way count."""
    nodes = {"a": {"x": -50, "y": -8}, "b": {"x": 50, "y": -8},
             "p": {"x": -30, "y": 2}, "q": {"x": 30, "y": 2}, "r": {"x": -30, "y": 1}}
    def edge(a, b, name):
        return {"from": a, "to": b, "name": name, "cls": "residential", "lanes": 1, "priority": 3,
                "passenger": True, "pts": [(nodes[a]["x"], nodes[a]["y"]), (nodes[b]["x"], nodes[b]["y"])]}
    net = Net(nodes, {"ab": edge("a", "b", "Kafkova"), "u1": edge("p", "q", None), "u2": edge("q", "r", None)})
    two = enclod.match_profile(net, 0, 0, "two-way")
    assert two["edges"] == [] and two["snap"].edge == "ab" and "jednosměrná" in two["reason"]
    assert enclod.match_profile(net, 0, 0, "one-way")["edges"] == ["ab"]


@pytest.mark.parametrize("offset_m, tls", [(25, "C"), (40, None)])
def test_controller_matches_a_tls_only_within_30_m(net, offset_m, tls):
    item = {"id": "x", "name": "999 Test", "operatingStatus": "Active",
            "position": {"coordinates": [C[0] + offset_m * M_LON, C[1]]}}
    ctrl, sensors, _ = invipo.match_controller(net, item, {}, [])
    assert ctrl["tls"] == tls and sensors == []
    if tls:
        assert ctrl["status"] == "matched" and ctrl["distanceM"] == pytest.approx(offset_m, abs=1)
    else:
        assert ctrl["status"] == "rejected" and "30 m" in ctrl["reason"]


def test_detector_group_goes_to_the_approach_it_points_at(net):
    """Layout pixels, y down, centre (100, 100): group VA lies west, VB at bearing 50° (40° from the east arm, 50°
    from the north arm); the tram detector DTA1 is skipped."""
    heads = [{"type": "SignalGroup", "element": "SignalGroupCarTrafficLights", "name": "VA",
              "position": {"x": 100 + dx, "y": 100 + dy}} for dx, dy in ((-10, 0), (10, 0), (0, -10), (0, 10))]
    dets = [{"type": "Detector", "name": n, "no": no, "position": {"x": x, "y": y}}
            for n, no, x, y in (("DVA21", 1, 40, 100), ("DVA22", 2, 20, 100), ("DVB21", 3, 146, 61.4),
                                ("DTA1", 4, 100, 160))]
    item = {"id": "x", "name": "999 Test", "operatingStatus": "Active", "position": {"coordinates": list(C)}}
    _, sensors, skipped = invipo.match_controller(net, item, {"elements": heads + dets}, [])
    by_id = {s["id"]: s for s in sensors}
    west, ne = by_id["invipo:x:VA"], by_id["invipo:x:VB"]
    assert west["status"] == "matched" and west["edges"] == ["wc"] and west["detectors"] == [1, 2]
    assert west["snap"]["headingErrorDeg"] < 30
    assert ne["status"] == "rejected" and ne["edges"] == [] and "o 40°" in ne["reason"]
    assert skipped == ["DTA1"]


@pytest.mark.parametrize("turn_deg, matched", [(20, True), (40, False)])
def test_section_turned_more_than_30_degrees_from_the_road_is_rejected(net, turn_deg, matched):
    """A 20 m section centred on edge wc, turned from east by turn_deg: its ends stay within 7 m of the road, so
    only the heading separates the cases."""
    cx, cy = net.xy(17.2515, 49.5900)
    dx, dy = 10 * math.sin(math.radians(90 - turn_deg)), 10 * math.cos(math.radians(90 - turn_deg))
    m = lines.match_line(net, [(cx - dx, cy - dy), (cx + dx, cy + dy)])
    if matched:
        assert {s.edge for s in m["snaps"]} == {"wc", "cw"} and m["headingError"] < 30
    else:
        assert "snaps" not in m and "30°" in m["reason"]


def test_a_directed_edge_stays_with_the_nearest_sensor_of_its_source():
    def s(id_, source, edges, dist):
        return {"id": id_, "source": source, "status": "matched", "reason": None, "edges": edges,
                "snap": {"distanceM": dist}}
    sensors = [s("rsd:far", "rsd", ["y", "z"], 5.0), s("rsd:near", "rsd", ["x", "y"], 1.0),
               s("telraam:1", "telraam", ["x"], 9.0)]
    resolve_conflicts(sensors)
    far, near, cam = sensors
    assert near["status"] == "matched" and cam["status"] == "matched"
    assert far["status"] == "rejected" and far["edges"] == [] and "y (rsd:near)" in far["reason"]
    assert conflicts(sensors) == []


def test_an_approach_held_out_only_in_part_fails_the_holdout_check():
    sensors = [{"id": "invipo:x:VA", "members": ["invipo:x:1", "invipo:x:2"]},
               {"id": "invipo:x:VB", "members": ["invipo:x:3"]}, {"id": "enclod:p"}]
    assert holdout_check(sensors, ["invipo:x:1", "invipo:x:2", "enclod:p"])["pass"]
    partial = holdout_check(sensors, ["invipo:x:1", "invipo:x:3"])
    assert not partial["pass"] and partial["value"] == 1 and "invipo:x:VA" in partial["label"]
