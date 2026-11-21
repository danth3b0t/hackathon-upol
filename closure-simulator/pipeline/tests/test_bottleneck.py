"""SUMO meso LTM against the point-queue reference. Each test runs the real engine (well under a second per run)."""
import xml.etree.ElementTree as ET
from bisect import bisect_right

import pytest

import bottleneck as b


@pytest.fixture(scope="module")
def work(tmp_path_factory):
    return tmp_path_factory.mktemp("work")


@pytest.fixture(scope="module")
def result(work):
    return b.build(work)


def decode(flat):
    t = x = 0
    out = []
    for i in range(0, len(flat), 2):
        t, x = t + flat[i], x + flat[i + 1]
        out.append((t / 2, x / 10))
    return out


def position(path, t):
    i = max(0, bisect_right([p[0] for p in path], t) - 1)
    if i == len(path) - 1:
        return path[-1][1]
    (t0, x0), (t1, x1) = path[i], path[i + 1]
    return x0 + (x1 - x0) * (t - t0) / (t1 - t0)


def test_playback_reproduces_sumo_positions(result, work):
    raw = {}
    for _, el in ET.iterparse(work / "spill_finite" / "fcd.xml"):
        if el.tag == "timestep":
            for v in el:
                raw.setdefault(int(v.get("id").split(".")[1]), []).append((float(el.get("time")), float(v.get("x"))))
            el.clear()
    trips = [decode(t) for t in result["scenarios"]["spill_finite"]["trips"]]
    worst = max(abs(position(trips[i], t) - x) for i, pts in raw.items() for t, x in pts)
    # simplification tolerance plus the 0.05 m / 0.25 s quantisation of the encoding
    assert worst <= b.PATH_TOLERANCE + 0.05 + 0.25 * b.SPEED


def test_vehicles_cross_the_bottleneck_exit_at_sumo_exit_times(result, work):
    sc = result["scenarios"]["bottleneck"]
    end = next(e["startM"] + e["lengthM"] for e in sc["edges"] if e["id"] == "bn")
    exits = [float(t) for v in ET.parse(work / "bottleneck" / "vehroutes.xml").getroot().iter("vehicle")
             for e, t in zip(v.find("route").get("edges").split(), v.find("route").get("exitTimes").split()) if e == "bn"]
    for path, t in zip(map(decode, sc["trips"]), exits):
        assert position(path, t - b.FCD_PERIOD) <= end + b.PATH_TOLERANCE
        assert position(path, t + b.FCD_PERIOD) >= end - b.PATH_TOLERANCE


def test_route_places_the_bottleneck_at_the_bridge(result):
    route = result["route"]
    assert route["bridgeDistanceM"] < 15  # the route passes the bridge start
    assert route["m"][0] == 0 and route["m"][-1] == max(
        sum(e["lengthM"] for e in sc["edges"]) for sc in result["scenarios"].values())


def discrete(arrival_headway, service_headway, n):
    """Independent FIFO recursion: departure = max(arrival, previous departure + service headway)."""
    out, last = [], None
    for i in range(n):
        a = i * arrival_headway
        last = a if last is None else max(a, last + service_headway)
        out.append((a, last))
    return out


def test_engine_matches_the_discrete_queue_within_one_step_per_vehicle(result):
    q = result["scenarios"]["bottleneck"]["bottleneck"]
    ref = discrete(6.0, 7.5, 600)
    assert ref[-1][1] / 60 == 74.875 and sum(d - a for a, d in ref) / 3600 == 74.875
    assert q["clearMin"] == pytest.approx(ref[-1][1] / 60, abs=b.STEP / 60)
    assert q["vehHours"] == pytest.approx(sum(d - a for a, d in ref) / 3600, abs=600 * b.STEP / 3600)
    assert q["peak"] == 120


def test_every_check_is_within_its_stated_tolerance(result):
    failed = [(name, c) for name, sc in result["scenarios"].items() for c in sc["checks"] if not c["ok"]]
    assert failed == []
    assert result["sumo"] == "Eclipse SUMO sumo 1.28.0"


def test_finite_storage_spills_back_without_changing_total_waiting(result):
    finite, long = result["scenarios"]["spill_finite"], result["scenarios"]["spill_long"]
    # physical bound: the link never holds more than its storage, and the finite one fills
    assert max(o for _, o in finite["storage"]["series"]) == finite["storage"]["capacity"] == 26
    assert long["storage"]["max"] < long["storage"]["capacity"]
    # the upper bottleneck is throttled to the exit's rate only when the link fills
    assert (finite["bnRatePerMin"], long["bnRatePerMin"]) == (6.0, 8.0)
    assert finite["bottleneck"]["peak"] > long["bottleneck"]["peak"] == 120
    # the same vehicles leave the same last server: waiting moves upstream, its total is unchanged
    assert finite["total"]["vehHours"] == pytest.approx(long["total"]["vehHours"], abs=600 * b.STEP / 3600)
    assert finite["vehiclesArrived"] == long["vehiclesArrived"] == 600


def test_a_misconfigured_bottleneck_fails_the_reference(tmp_path):
    # 8 s headway serves 7.5 veh/min instead of 8: the queue should peak at 150, not 120
    wrong = {"bottleneck": [("up", 2000, None), ("bn", 100, 8.0), ("down", 1000, None)]}
    checks = {c["id"]: c for c in b.build(tmp_path, wrong)["scenarios"]["bottleneck"]["checks"]}
    assert checks["peak"]["engine"] == 150 and not checks["peak"]["ok"]
    assert not checks["clearMin"]["ok"] and not checks["vehHours"]["ok"]


def test_storage_follows_sumo_segmentation():
    assert b.storage(196) == 26  # two 98 m segments of 13 vehicles
    assert b.storage(100) == 13  # one segment
    assert b.storage(5) == 1  # an empty segment always admits one vehicle
