"""Day-type demand: thin/clone per kind and departure hour."""
import xml.etree.ElementTree as ET

import pytest

from demand import daytype

KINDS = {"z1": "internal", "z2": "internal", "g1": "gateway", "g2": "gateway"}


def trips(tmp_path, n=400):
    rows = []
    for i in range(n):
        o, d = [("z1", "z2"), ("g1", "z1"), ("z2", "g2"), ("g1", "g2")][i % 4]
        rows.append(f'<trip id="{i}" depart="{8 * 3600 + i * 9:.2f}" from="a" to="b" fromTaz="{o}" toTaz="{d}"/>')
    p = tmp_path / "trips.xml"
    p.write_text("<routes>" + "".join(rows) + "</routes>")
    return p


def test_weekday_factors_are_one_and_weekend_keeps_the_measured_daily_ratio():
    assert daytype.hour_factors("wd") == pytest.approx([1.0] * 24)
    for dt in ("sat", "sun"):
        f = daytype.hour_factors(dt)
        assert sum(f[h] * daytype.SHARES["wd"][h] for h in range(24)) / 100 == pytest.approx(daytype.RATIO[dt], 0.01)


def test_internal_doubles_with_unique_ids_sorted_departures_inside_the_hour(tmp_path):
    out = tmp_path / "wd" / "trips.xml"
    r = daytype.scale_trips(trips(tmp_path), out, "wd", kinds=KINDS)
    assert r["perKind"] == {"internal": 200, "inbound": 100, "outbound": 100, "through": 100}
    got = list(ET.parse(out).getroot().iter("trip"))
    departs = [float(t.get("depart")) for t in got]
    assert len({t.get("id") for t in got}) == len(got) == 500 and departs == sorted(departs)
    assert all(8 * 3600 <= x < 9 * 3600 for x in departs)
    # same seed, same file
    again = tmp_path / "again.xml"
    daytype.scale_trips(trips(tmp_path), again, "wd", kinds=KINDS)
    assert again.read_bytes() == out.read_bytes()


def test_saturday_morning_is_thinned(tmp_path):
    r = daytype.scale_trips(trips(tmp_path), tmp_path / "sat.xml", "sat", kind_factors=dict.fromkeys(
        ("internal", "inbound", "outbound", "through"), 1.0), kinds=KINDS)
    expected = 400 * daytype.hour_factors("sat")[8]
    assert abs(r["trips"] - expected) < 4 * (expected * 0.25) ** 0.5
