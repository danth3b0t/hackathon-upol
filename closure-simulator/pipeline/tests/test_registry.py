"""Closure registry and holdout lock on a tiny hand-made archive (offline).

Fixture geometry: development event A at the bridge, held-out event B in Hodolany 1.5 km east, sealed event C in the
centre. EnCLOD p2 lies within 1 km of both A and B. Invipo c2 is the farthest controller from A and B, but confounder D
(31 days in the Invipo window) lies 0.65 km from it; c5, 0.45 km from c2, is 0.72 km from confounder E (30 days). c4 is
farther but misses a day of the first week, c3 is farther but disabled.
"""
import gzip
import json
import shutil
from datetime import date, timedelta
from pathlib import Path

import duckdb
import pytest

from network.audit import rings
from registry import lock, ndic
from registry.__main__ import Paths, run

FIX = Path(__file__).resolve().parent / "fixtures" / "registry"
SENSORS = json.loads((FIX / "sensors.json").read_text())


def parquet(path, rows, casts=""):
    con = duckdb.connect()
    con.execute("SET TimeZone = 'UTC'")
    src = path.with_suffix(".rows.json")
    src.write_text(json.dumps(rows))
    select = f"SELECT * REPLACE ({casts})" if casts else "SELECT *"
    con.execute(f"COPY ({select} FROM read_json('{src}')) TO '{path}' (FORMAT parquet)")


def gz(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(gzip.compress(json.dumps(obj).encode()))


@pytest.fixture
def paths(tmp_path):
    parquet(tmp_path / "events.parquet", json.loads((FIX / "ndic.json").read_text()),
            "valid_from::TIMESTAMPTZ AS valid_from, valid_to::TIMESTAMPTZ AS valid_to")
    parquet(tmp_path / "profiles.parquet", SENSORS["enclod_profiles"])
    parquet(tmp_path / "counts.parquet", SENSORS["enclod_counts"], "ts::TIMESTAMPTZ AS ts")
    parquet(tmp_path / "telraam.parquet", SENSORS["telraam_segments"], "first_data::TIMESTAMPTZ AS first_data")
    raw = tmp_path / "invipo"
    gz(raw / "items.json.gz", SENSORS["invipo_items"])
    for item, elements in SENSORS["invipo_layouts"].items():
        gz(raw / "layout" / f"{item}.json.gz", {"itemId": item, "elements": elements})
    for item, n in SENSORS["first_week_days"].items():  # one record at local noon of each of the first n days
        gz(raw / "detector-data" / "2026-04-01" / f"{item}.json.gz",
           [{"intervalStart": f"{date(2026, 4, 1) + timedelta(days=d)}T10:00:00.000Z"} for d in range(n)])
    shutil.copy(FIX / "registry.json", tmp_path / "events-registry.json")
    return Paths(registry=tmp_path / "events-registry.json", lock=tmp_path / "holdout.lock.json",
                 out=tmp_path / "events.json", events=tmp_path / "events.parquet",
                 enclod_profiles=tmp_path / "profiles.parquet", enclod_counts=tmp_path / "counts.parquet",
                 telraam_segments=tmp_path / "telraam.parquet", invipo=raw, boundary=FIX / "boundary.json")


@pytest.fixture
def staged(paths):
    con = duckdb.connect()
    con.execute("SET TimeZone = 'UTC'")
    ndic.load(con, paths.events)
    counts = ndic.select(con, rings(paths.boundary))
    return con, counts


def test_each_record_is_excluded_by_its_first_failing_rule(staged):
    con, counts = staged
    reasons = dict(con.execute("SELECT id, excluded_by FROM staged").fetchall())
    assert reasons == {"acc": "type", "out": "outside", "bad": "inconsistent", "crash": "incident",
                       "short": "short", "w1dup": "duplicate", "day": None,  # 23 h 59 min: a whole local day
                       "w1": None, "w1near": None, "w2": None, "w3": None, "w4": None, "w5": None}
    assert counts == {"records": 13, "selected": 7,
                      "excluded": {"type": 1, "outside": 1, "inconsistent": 1, "incident": 1, "short": 1,
                                   "duplicate": 1}}


def test_exact_duplicates_are_flagged_across_types_but_moved_points_are_not(staged):
    con, _ = staged
    dup = dict(con.execute("SELECT id, duplicate_of FROM staged WHERE id LIKE 'w1%'").fetchall())
    assert dup == {"w1": None, "w1dup": "w1", "w1near": None}
    with pytest.raises(ValueError, match="w1dup \\(duplicate of w1\\)"):
        ndic.records(con, ["w1", "w1dup"])


def test_an_unknown_ndic_id_fails_and_writes_nothing(paths):
    reg = json.loads(paths.registry.read_text())
    reg["events"][1]["ndic"].append("68ffffffffffffffffffffff")
    paths.registry.write_text(json.dumps(reg))
    with pytest.raises(ValueError, match="68ffffffffffffffffffffff"):
        run(paths, now="2026-11-21T12:00:00Z")
    assert not paths.lock.exists() and not paths.out.exists()


def test_held_out_sensors_follow_the_rule_and_never_reach_a_development_event(paths):
    registry, _, out = run(paths, now="2026-11-21T12:00:00Z")
    by_id = {e["id"]: e for e in out["events"]}
    # green-arrow car detector DSA1 is a sensor, pedestrian detector DPA1 is not
    assert by_id["B"]["sensors"] == ["enclod:p2", "invipo:c1:1", "invipo:c1:6"]
    assert registry["corridor"]["seed"]["id"] == "c5"  # c2 is blocked by D (31 days); E (30 days) blocks nothing
    assert [c["id"] for c in registry["corridor"]["controllers"]] == ["c5"]
    assert {b["id"]: b["events"] for b in registry["corridor"]["blocked"]} == {"c1": ["B"], "c2": ["D"]}
    assert out["heldOutSensors"] == ["enclod:p2", "invipo:c1:1", "invipo:c1:6", "invipo:c5:4"]
    assert by_id["A"]["sensors"] == ["enclod:p1"]  # p2 is within 1 km of A too, but held out
    assert (by_id["A"]["from"], by_id["A"]["to"]) == ("2025-11-03", "2025-12-07")  # Europe/Prague dates


def test_lock_refuses_a_changed_registry_until_refreeze_records_the_old_hash(paths):
    _, first, _ = run(paths, now="2026-11-21T12:00:00Z")
    frozen = paths.lock.read_bytes()
    _, again, _ = run(paths, now="2026-11-22T12:00:00Z")
    assert again["sha256"] == first["sha256"] and paths.lock.read_bytes() == frozen

    reg = json.loads(paths.registry.read_text())
    reg["events"][1]["title"] = "Hodolany, upraveno"
    paths.registry.write_text(json.dumps(reg))
    published = paths.out.read_bytes()
    with pytest.raises(lock.Refused, match="Changed events: B"):
        run(paths, now="2026-11-23T12:00:00Z")
    assert paths.lock.read_bytes() == frozen and paths.out.read_bytes() == published

    _, refrozen, out = run(paths, refreeze=True, now="2026-11-23T12:00:00Z")
    assert refrozen["sha256"] != first["sha256"]
    assert refrozen["supersedes"] == [{"sha256": first["sha256"], "frozenAt": "2026-11-21T12:00:00Z"}]
    assert out["lock"] == {"sha256": refrozen["sha256"], "frozenAt": "2026-11-23T12:00:00Z",
                           "file": str(paths.lock)}


def test_sealed_events_carry_sensor_ids_only_and_their_window_is_never_read(paths):
    # detector data inside C's window that cannot even be decompressed: reading it would fail the run
    poisoned = paths.invipo / "detector-data" / "2026-07-08" / "c1.json.gz"
    poisoned.parent.mkdir(parents=True)
    poisoned.write_bytes(b"not gzip")
    registry, _, out = run(paths, now="2026-11-21T12:00:00Z")
    [sealed] = [e for e in registry["events"] if e["role"] == "sealed"]
    assert set(sealed) == {"id", "title", "role", "from", "to", "lon", "lat", "streets", "ndic", "sources", "note",
                           "sensors", "records", "nearby"}
    assert sealed["sensors"] == ["telraam:7"]
    assert {k for r in sealed["records"] for k in r} == {"id", "type", "from", "to", "lon", "lat", "excludedBy",
                                                         "duplicateOf"}
    assert [set(e) for e in out["events"]] == [set(("id", "title", "from", "to", "role", "lon", "lat", "streets",
                                                    "ndic", "sources", "sensors", "note"))] * 5
