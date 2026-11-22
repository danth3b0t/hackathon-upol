"""GEH evaluation: the formula, lane collapsing, live detector-days, eligibility and the holdout guard."""
from datetime import date

import pytest

from evaluate import geh as G
from evaluate.__main__ import build
from registry.lock import digest


@pytest.mark.parametrize("m, c, expected", [(0, 0, 0.0), (100, 100, 0.0), (150, 100, 4.472), (0, 50, 10.0),
                                            (50, 0, 10.0)])
def test_geh_hand_cases(m, c, expected):
    assert G.geh(m, c) == pytest.approx(expected, abs=1e-3)


def test_positions_on_one_lane_collapse_and_numbered_lanes_stay_apart():
    assert len({G.lane_key(n, i) for i, n in enumerate(["DVE21", "DVE31", "DVE41"])}) == 1
    assert len({G.lane_key(n, i) for i, n in enumerate(["DVB 1", "DVB 2"])}) == 2
    assert G.lane_key("weird", 7) != G.lane_key("weird", 8)


def test_day_types_put_holidays_with_sundays():
    assert G.day_type(date(2026, 9, 26)) == "sat" and G.day_type(date(2026, 9, 27)) == "sun"
    assert G.day_type(date(2026, 9, 28)) == "sun"  # Monday, St Wenceslas
    assert G.day_type(date(2026, 4, 3)) == "sun" and G.day_type(date(2026, 4, 6)) == "sun"  # Good Friday, Easter Monday
    assert G.day_type(date(2026, 9, 29)) == "wd" and G.day_type(date(2026, 12, 29)) is None
    assert G.days((date(2026, 9, 5), date(2026, 10, 4)), "sun") == [date(2026, 9, d) for d in (6, 13, 20, 27, 28)] + [
        date(2026, 10, 4)]


def test_dead_detector_day_is_dropped_and_a_missing_hour_on_a_live_day_is_zero():
    d1, d2 = date(2026, 9, 7), date(2026, 9, 8)
    lanes = {"1": ["a", "b"], "2": ["c"]}
    counts = {("a", d1): [5] * 24, ("b", d1): [9] * 23 + [0], ("c", d1): [1] * 24, ("c", d2): [1] * 24}
    records = {("a", d1): 84, ("b", d1): 60, ("c", d1): 84, ("a", d2): 59, ("c", d2): 84}
    out = G.approach_days(lanes, records, counts, [d1, d2])
    assert out == [[10] * 23 + [6]]  # d2: lane 1 has no live detector; b's missing hour 23 counts as 0


def fixture():
    sensors = [
        {"id": "enclod:A", "source": "enclod", "name": "A", "lon": 17, "lat": 49, "status": "matched",
         "edges": ["x", "y"]},
        {"id": "enclod:H", "source": "enclod", "name": "H", "lon": 17, "lat": 49, "status": "matched",
         "edges": ["x", "y"]},
        {"id": "enclod:O", "source": "enclod", "name": "O", "lon": 17, "lat": 49, "status": "matched",
         "edges": ["x", "off"]},
        {"id": "invipo:i:VA", "source": "invipo", "name": "VA", "lon": 17, "lat": 49, "status": "matched",
         "edges": ["x"], "members": ["invipo:i:1", "invipo:i:2"]},
        {"id": "invipo:i:VB", "source": "invipo", "name": "VB", "lon": 17, "lat": 49, "status": "matched",
         "edges": ["y"], "members": ["invipo:i:3", "invipo:i:4"]},
        {"id": "invipo:i:VC", "source": "invipo", "name": "VC", "lon": 17, "lat": 49, "status": "matched",
         "edges": ["y"], "members": ["invipo:i:5"]},
    ]
    events = {"heldOutSensors": ["enclod:H", "invipo:i:4"],
              "events": [{"id": "E", "role": "sealed", "from": "2027-01-01", "to": "2027-02-01",
                          "sensors": ["invipo:i:5"]}]}
    lock = {"rules": {}}
    lock["sha256"] = digest({**events, "rules": {}})
    events["lock"] = {"sha256": lock["sha256"]}
    base = {"meta": {"hours": list(range(24)), "runId": "r", "netSha256": "n"}, "edges": ["x", "y", "off"],
            "flow": [[100] * 24, [50] * 24, [0] * 24]}
    return base, sensors, events, lock


def test_only_eligible_counters_are_read_and_the_rest_carry_a_reason():
    base, sensors, events, lock = fixture()
    asked = []

    def enclod_read(ids, days_):
        asked.extend(f"enclod:{i}" for i in ids)
        return {("A", h): (12, 150 / 0.85, 0, 999) for h in range(24)}

    def invipo_read(dets, days_):
        asked.extend(dets)
        records = {(d, day): 84 for d in dets for day in days_}
        counts = {(d, day): [80 if d.endswith(":1") else 20] * 24 for d in dets for day in days_}
        return records, counts

    layout = {("i", 1): "DVA21", ("i", 2): "DVA31"}  # two positions on lane 1: max, not sum
    out = build(base, sensors, events, lock, {"x", "y"}, {"s": (85, 100)}, set(), enclod_read, layout, invipo_read)
    assert sorted(asked) == ["enclod:A", "invipo:i:1", "invipo:i:2"]
    by = {c["id"]: c for c in out["counters"]}
    assert {k for k, c in by.items() if c["status"] == "scored"} == {"enclod:A", "invipo:i:VA"}
    assert "heldOutSensors" in by["enclod:H"]["reason"] and "heldOutSensors" in by["invipo:i:VB"]["reason"]
    assert "sealed" in by["invipo:i:VC"]["reason"] and "hlavní souvislou síť" in by["enclod:O"]["reason"]
    assert by["invipo:i:VA"]["hours"][8]["observed"]["median"] == 80
    assert by["enclod:A"]["hours"][8]["gehCar"] == pytest.approx(G.geh(150, 150))
    assert by["enclod:A"]["band"] == "lt5"
    head = next(s for s in out["summary"] if (s["scope"], s["hours"], s["adjust"]) == ("all", "06-20", "car"))
    assert head["n"] == 28 and head["counters"] == 2 and out["meta"]["carShare"]["value"] == 0.85


def test_a_changed_holdout_refuses_to_score():
    base, sensors, events, lock = fixture()
    events["heldOutSensors"].pop()
    with pytest.raises(ValueError, match="holdout"):
        build(base, sensors, events, lock, {"x", "y"}, {}, set(), None, {}, None)
