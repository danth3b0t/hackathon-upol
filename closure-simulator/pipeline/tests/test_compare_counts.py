"""Exercise the scorecard on whole hours, not inferred zero quarters."""
import duckdb
import pytest

from compare_counts import build
from registry.lock import digest


def test_compares_only_complete_local_weekday_hours_and_eligible_profiles(tmp_path):
    path = tmp_path / "counts.parquet"
    with duckdb.connect() as con:
        con.execute("SET TimeZone='Europe/Prague'")
        # First ten weekdays: zero entries, one exit per quarter. The weekend is much busier.
        # Jan 26 has a duplicate quarter instead of :45; Jan 27 has a missing count.
        con.execute("""
            COPY (SELECT p AS PROFIL_ID,
                  d::TIMESTAMPTZ + interval '2 hours' + interval '15 minutes' *
                      (CASE WHEN day(d)=26 AND q=3 THEN 2 ELSE q END) AS CAS,
                  CASE WHEN day(d)=27 AND q=0 THEN NULL WHEN isodow(d)>5 THEN 100 ELSE 0 END AS VJEZD,
                  -1 AS VYJEZD
                  FROM generate_series(date '2026-01-12',date '2026-01-27',interval '1 day') t(d),
                       range(4) quarters(q), unnest(['A','H']) profiles(p))
            TO ? (FORMAT PARQUET)""", [str(path)])
    sensors = [dict(id="enclod:"+p, name=p, lon=0, lat=0, source="enclod", status="matched", edges=["x","y"])
               for p in ("A","H")]
    events = {"events": [], "heldOutSensors": ["enclod:H"]}
    lock = {"sha256": digest({**events,"rules": {}}), "rules": {}}
    events["lock"] = {"sha256": lock["sha256"]}
    base = {"meta":{"hours": list(range(24)), "runId":"test","netSha256":"net"},
            "edges":["y","x"], "flow":[[3]*24,[2]*24]}
    card = build(base, sensors, events, lock, path)
    assert [s["name"] for s in card["sites"]] == ["A"]
    hours = card["sites"][0]["hours"]
    assert hours[2] == {"model":5,"days":10,"observed":{"min":4,"median":4,"max":4}}
    assert hours[1] == {"model":5,"days":0,"observed":None}
    events["heldOutSensors"].clear()
    with pytest.raises(ValueError,match="holdout"):
        build(base,sensors,events,lock,path)
