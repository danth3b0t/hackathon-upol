"""Raw -> aggregate checks on the real extract. Skipped when no raw copy is available.

Set CLOSURE_RAW to the raw file, or keep the shared cache / a fetch_enclod.py output at the default locations.
"""
import os
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import json
import pytest

import replay

CANDIDATES = [os.environ.get("CLOSURE_RAW"),
              replay.ROOT.parent / "route-optimizer" / "scripts" / ".cache" / "enclod_autumn2025.json",
              replay.ROOT / "data" / "raw" / "enclod_17listopadu_2025-10_11.json"]
RAW = next((Path(p) for p in CANDIDATES if p and Path(p).exists()), None)
pytestmark = pytest.mark.skipif(RAW is None, reason="no raw EnCLOD extract available")

JIH, SEVER = "eQsZv5msUDjLgqEAHMSAp4", "d2Hj5pr3FdEdriazkwzU3k"
# Review anchors of the earlier measurement ticket (% of the before mean, before/during days).
ANCHORS = {
    ("day", "legacy"): {JIH: (15.3, 21, 14), SEVER: (15.9, 21, 14)},
    ("am", "legacy"): {JIH: (3.7, 21, 14), SEVER: (-0.8, 21, 14)},
    ("am", "complete"): {JIH: (13.1, 20, 13), SEVER: (8.1, 20, 13)},
    ("mid", "legacy"): {JIH: (23.2, 21, 14), SEVER: (24.5, 21, 14)},
    ("mid", "complete"): {JIH: (13.5, 20, 13), SEVER: (14.3, 21, 13)},
}


@pytest.fixture(scope="module")
def result(tmp_path_factory):
    return replay.build(str(RAW), tmp_path_factory.mktemp("work"))


def test_input_rows_match_the_pinned_extract(result):
    assert result["input"]["rowsSha256"] == replay.PINNED_ROWS_SHA256
    assert result["input"]["rowsUsed"] == 10490


@pytest.mark.parametrize("key", ANCHORS)
def test_review_anchors(result, key):
    window, rule = key
    for site, (pct, n_pre, n_works) in ANCHORS[key].items():
        r = result["summary"][site][window][rule]
        assert (round(r["pct"], 1), r["pre"]["n"], r["works"]["n"]) == (pct, n_pre, n_works)


def test_window_means_match_an_independent_recomputation(result):
    """Plain Python + zoneinfo over the raw rows, without DuckDB or the pipeline's slot grid."""
    tz = ZoneInfo("Europe/Prague")
    holidays = {date(2025, 10, 28), date(2025, 11, 17)}
    for site in (JIH, SEVER):
        rows = [r for r in json.loads(RAW.read_text()) if r["PROFIL_ID"] == site]
        total, quarters = defaultdict(int), defaultdict(list)
        for r in rows:
            t = datetime.fromisoformat(r["TIMESTAMP"]).astimezone(tz)
            total[t.date()] += r["INTENZITA"] or 0
            quarters[t.date()].append((t.hour, t.minute, r["INTENZITA"]))
        pre = sorted(d for d in total if d.weekday() < 5 and d not in holidays and d < date(2025, 11, 3))
        cut = 0.6 * sorted(total[d] for d in pre)[len(pre) // 2]
        pre = [d for d in pre if total[d] >= cut]
        cut = 0.6 * sorted(total[d] for d in pre)[len(pre) // 2]
        works = [d for d in total if d.weekday() < 5 and d not in holidays and d >= date(2025, 11, 3)
                 and total[d] >= cut]
        for w in replay.WINDOWS:
            def in_window(d):
                return [(h, m, v) for h, m, v in quarters[d] if w["start"] <= h < w["end"]]

            def expected(d):
                n = sum(1 for h in range(24) if w["start"] <= h < w["end"]) * 4
                return n + (4 if d == date(2025, 10, 26) and w["start"] <= 2 < w["end"] else 0)

            for rule in replay.RULES:
                for g, days in (("pre", pre), ("works", works)):
                    if rule == "complete":
                        days = [d for d in days if len({(h, m) for h, m, _ in in_window(d)}) == expected(d)
                                == len(in_window(d)) and all(v is not None for *_, v in in_window(d))]
                    mean = sum(sum(v or 0 for *_, v in in_window(d)) for d in days) / len(days)
                    got = result["summary"][site][w["id"]][rule][g]
                    assert got["n"] == len(days) and got["mean"] == pytest.approx(mean, abs=1e-9)


def test_legacy_profile_sums_to_the_legacy_window_mean(result):
    labels = result["profileLabels"]
    for site in (JIH, SEVER):
        for w in replay.WINDOWS:
            idx = [i for i, l in enumerate(labels) if w["start"] <= int(l[:2]) < w["end"]]
            for g in ("pre", "works"):
                prof = result["profiles"][site]["legacy"][g]["v"]
                mean = result["summary"][site][w["id"]]["legacy"][g]["mean"]
                assert sum(prof[i] for i in idx) == pytest.approx(mean, abs=0.0005 * len(idx))


def test_3_november_morning_has_no_records_but_counts_in_the_legacy_rule(result):
    for site in (JIH, SEVER):
        d = next(x for x in result["days"][site] if x["date"] == "2025-11-03")
        assert d["legacy"] is True
        assert {k: d["windows"]["am"][k] for k in ("expected", "present", "missing", "sum")} == \
            {"expected": 4, "present": 0, "missing": 4, "sum": 0}
        assert (d["windows"]["mid"]["expected"], d["windows"]["mid"]["present"]) == (12, 10)
        assert [(g["from"], g["count"], g["next"]["label"]) for g in d["gaps"]] == [("02:00", 30, "09:30")]
        assert d["burst"] == [38, 39]  # 09:30 and 09:45, the first two quarters after the gap
        assert "2025-11-03" not in result["summary"][site]["am"]["complete"]["works"]["dates"]
