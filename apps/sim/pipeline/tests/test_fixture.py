"""Hand-computed expectations on a 23-row fixture (see the comments in the expected values)."""
import json
from pathlib import Path

import pytest

import replay

FIXTURE = Path(__file__).with_name("fixture_rows.json")
SITE = {"id": "FIX", "name": "fixture", "short": "FIX", "lon": 0.0, "lat": 0.0}


@pytest.fixture(scope="module")
def result(tmp_path_factory):
    return replay.build(str(FIXTURE), tmp_path_factory.mktemp("work"), site_meta=[SITE])


def day(result, iso):
    return next(d for d in result["days"]["FIX"] if d["date"] == iso)


def slot(result, iso, label):
    d = day(result, iso)
    labels = d["labels"] or result["profileLabels"]
    return d["s"][labels.index(label)], d["v"][labels.index(label)]


def test_quarter_states_keep_zero_missing_duplicate_and_null_apart(result):
    assert slot(result, "2025-10-23", "07:15") == ("z", 0)
    assert slot(result, "2025-11-04", "07:30") == ("m", None)
    assert slot(result, "2025-11-04", "07:15") == ("c", 22)  # 10 and 12 at the same instant
    assert day(result, "2025-11-04")["dups"] == [{"i": 29, "values": [10, 12]}]
    assert slot(result, "2025-11-05", "10:00") == ("n", None)


def test_utc_rows_land_in_europe_prague_days_and_windows(result):
    # 05:00 UTC is 07:00 in October (CEST) but 06:00 UTC is 07:00 in November (CET)
    assert day(result, "2025-10-23")["windows"]["am"]["sum"] == 50 + 0 + 30 + 20
    assert day(result, "2025-11-04")["windows"]["am"]["sum"] == 60 + 10 + 12 + 30
    # 22:30 UTC on 23 Oct counts towards 24 Oct
    assert day(result, "2025-10-23")["total"] == 200
    assert day(result, "2025-10-24")["total"] == 100
    dst = day(result, "2025-10-26")
    assert len(dst["s"]) == 100 and dst["labels"].count("02:15") == 2 and dst["dups"] == []
    assert [dst["v"][i] for i, l in enumerate(dst["labels"]) if l == "02:15"] == [5, 7]


def test_extract_edges_are_outside_not_missing(result):
    assert day(result, "2025-10-01")["s"][:8] == "x" * 8 and day(result, "2025-10-01")["s"][8] == "m"
    assert day(result, "2025-12-01")["s"][:4] == "mmmm" and set(day(result, "2025-12-01")["s"][4:]) == {"x"}


def test_legacy_day_rule_uses_upper_middle_median_and_retained_baseline(result):
    # pre totals 200 and 100: upper middle 200, cutoff 120 drops 24 Oct; works cutoff 0.6 x 200 = 120
    reasons = {d["date"]: (d["legacy"], d["reason"]) for d in result["days"]["FIX"]}
    assert reasons["2025-10-23"] == (True, None)
    assert reasons["2025-10-24"] == (False, "below_share")
    assert reasons["2025-10-26"] == (False, "weekend")
    assert reasons["2025-10-28"] == (False, "holiday")
    assert reasons["2025-11-04"] == (True, None)  # 237
    assert reasons["2025-11-05"] == (True, None)  # 160
    assert reasons["2025-11-06"] == (False, "below_share")  # 50
    assert reasons["2025-11-07"] == (False, "no_rows")
    assert reasons["2025-11-17"] == (False, "holiday")


def test_window_means_under_both_rules(result):
    am = result["summary"]["FIX"]["am"]
    assert (am["legacy"]["pre"]["mean"], am["legacy"]["works"]["mean"]) == (100, (112 + 160) / 2)
    assert (am["legacy"]["pre"]["n"], am["legacy"]["works"]["n"]) == (1, 2)
    assert am["legacy"]["pct"] == pytest.approx(36.0)
    # the duplicate and the missing quarter make 4 Nov incomplete
    assert am["complete"]["works"]["dates"] == ["2025-11-05"]
    assert (am["complete"]["abs"], am["complete"]["pct"]) == (60, pytest.approx(60.0))
    assert day(result, "2025-11-04")["windows"]["am"] == {
        "expected": 4, "present": 3, "missing": 1, "outside": 0, "zero": 0, "null": 0, "dup": 1,
        "sum": 112, "complete": False}


def test_zero_baseline_has_no_percentage_and_no_days_is_unavailable(result):
    mid = result["summary"]["FIX"]["mid"]
    assert mid["legacy"]["pre"]["mean"] == 0 and mid["legacy"]["pct"] is None
    assert mid["complete"]["pre"] == {"mean": None, "n": 0, "dates": []}
    assert mid["complete"]["abs"] is None and mid["complete"]["pct"] is None


def test_profiles_state_their_denominators(result):
    labels = result["profileLabels"]
    legacy, complete = result["profiles"]["FIX"]["legacy"]["works"], result["profiles"]["FIX"]["complete"]["works"]
    i15, i30 = labels.index("07:15"), labels.index("07:30")
    assert (legacy["v"][i15], legacy["n"][i15]) == ((22 + 40) / 2, 2)
    assert (legacy["v"][i30], legacy["n"][i30]) == ((0 + 40) / 2, 2)
    assert (complete["v"][i15], complete["n"][i15]) == (40, 1)
    assert (complete["v"][i30], complete["n"][i30]) == (40, 1)


def test_changed_input_is_refused_without_explicit_override(tmp_path):
    with pytest.raises(SystemExit, match="input rows for the two sites changed"):
        replay.main(["--raw", str(FIXTURE), "--out", str(tmp_path / "r.json"), "--work", str(tmp_path)])
    assert not (tmp_path / "r.json").exists()


def test_timestamps_without_offset_are_rejected(tmp_path):
    raw = tmp_path / "raw.json"
    raw.write_text(json.dumps([{"PROFIL_ID": "FIX", "TIMESTAMP": "2025-10-23T05:00:00", "INTENZITA": 1}]))
    with pytest.raises(ValueError, match="explicit UTC offset"):
        replay.build(str(raw), tmp_path, site_meta=[SITE])
