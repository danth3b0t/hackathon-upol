"""Archive normalisers and cache on tiny hand-made raw responses (offline)."""
import gzip
import io
import json
from datetime import UTC, date, datetime
from urllib.error import HTTPError
from zoneinfo import ZoneInfo

import pytest

from archive import common, events, invipo, telraam

PRAGUE = ZoneInfo("Europe/Prague")


def seed(raw, rel, obj):
    path = raw / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(gzip.compress(json.dumps(obj).encode()))


def event(id_, description, lon=17.25):
    return {"type": "Feature", "geometry": {"type": "Point", "coordinates": [lon, 49.59]},
            "properties": {"id": id_, "itemId": None, "type": "Closure", "title": "Uzavírka",
                           "description": description, "from": "2025-11-02T23:00:00.000Z",
                           "to": "2025-12-07T22:59:00.000Z", "isReadonly": True, "source": "NDIC",
                           "timestamp": "2025-10-29T10:00:00.000Z", "important": False}}


def events_page(n, total_pages, features):
    return {"meta": {"documents": {"total": 3}, "page": {"actual": n, "size": 2, "total": total_pages}},
            "data": features}


EVENT_PAGES = [events_page(1, 2, [event("a1", "Velkomoravská 1+1"), event("a2", "Velkomoravská 1+1")]),
               events_page(2, 2, [event("a3", "Velkomoravská 1+1", lon=17.26)])]


def build_events(tmp_path, work="work"):
    for n, page in enumerate(EVENT_PAGES, 1):
        seed(tmp_path / "raw", f"events/page_{n:04d}.json.gz", page)
    con = common.connect()
    entry = events.archive(common.Client(tmp_path / "raw", offline=True), con, tmp_path / work)
    return entry, con


@pytest.fixture
def invipo_day(tmp_path, monkeypatch):
    """One controller, one 25-hour local day (end of DST): an explicit zero and a missing interval."""
    monkeypatch.setattr(invipo, "FIRST", date(2026, 10, 25))
    monkeypatch.setattr(invipo, "LAST", date(2026, 10, 25))
    raw = tmp_path / "raw"
    seed(raw, "invipo/items.json.gz", [{"id": "c1", "name": "120 Velkomoravská", "class": "TrafficLightController",
                                        "operatingStatus": "Active", "position": {"coordinates": [17.27, 49.58]}}])
    seed(raw, "invipo/layout/c1.json.gz", {"itemId": "c1", "elements": [
        {"type": "Detector", "name": "DVA11", "no": 1, "position": {"x": 1, "y": 2}}]})
    rec = lambda start, end, vph: {"intervalStart": start, "intervalEnd": end, "controllerId": "x", "id": start,
                                   "detectorId": 1, "isProcessed": True, "isValid": True,
                                   "originalVehiclesPerHour": vph, "vehiclesPerHour": vph, "itemId": "c1"}
    seed(raw, "invipo/detector-data/2026-10-25/c1.json.gz", [
        rec("2026-10-24T22:00:00.000Z", "2026-10-24T22:10:00.000Z", 60),  # 00:00 CEST on 25 Oct
        rec("2026-10-25T00:50:00.000Z", "2026-10-25T01:00:00.000Z", 0),   # 02:50 CEST, explicit zero
        # 2026-10-25T01:00Z (02:00 CET, the repeated hour) is not in the response
        rec("2026-10-25T01:10:00.000Z", "2026-10-25T01:20:00.000Z", 12),  # 02:10 CET
        rec("2026-10-25T22:50:00.000Z", "2026-10-25T23:00:00.000Z", 6),   # 23:50 CET, still 25 Oct
    ])
    con = common.connect()
    invipo.archive(common.Client(raw, offline=True), con, tmp_path / "work")
    return tmp_path / "work" / "invipo_detector_data.parquet"


@pytest.fixture
def telraam_day(tmp_path, monkeypatch):
    """One segment, one local day: hour 03 has no uptime (website shows 0), hour 04 a measured zero."""
    monkeypatch.setattr(telraam, "SEGMENTS", {1: "fixture"})
    monkeypatch.setattr(telraam, "LAST", date(2026, 11, 2))
    raw = tmp_path / "raw"
    seed(raw, "telraam/segment/1.json.gz", {"features": [{
        "geometry": {"type": "MultiLineString", "coordinates": [[[17.26, 49.59], [17.27, 49.6]]]},
        "properties": {"timezone": "Europe/Prague", "instances": [
            {"first_data_package": "2026-11-02T06:00:00Z", "last_data_package": "2026-11-02T22:00:00Z"}]}}]})
    series = lambda value: [0 if h in (3, 4) else value for h in range(24)]
    hourly = {m: series(0) for m in telraam.MODES} | {"car": series(10), "speed_V85": series(40),
                                                      "pctUp": [0 if h == 3 else 1 for h in range(24)]}
    seed(raw, "telraam/hourly/1/2026-11.json.gz",
         {"labels": [f"2026-11-02 {h:02d}:00" for h in range(24)], "data": hourly})
    direction = {f"{m}_{s}": series(5 if m == "car" else 0) for m in telraam.MODES for s in ("lft", "rgt")}
    seed(raw, "telraam/direction/1/2026-11-02.json.gz", {"labels": [], "data": direction})
    con = common.connect()
    telraam.archive(common.Client(raw, offline=True), con, tmp_path / "work")
    return tmp_path / "work" / "telraam_hourly.parquet"


def test_canonical_hash_ignores_row_order_and_repeats_across_rebuilds(tmp_path):
    con = common.connect()
    rows = [("2026-10-25T00:50:00Z", "a", 0), ("2026-10-25T01:10:00Z", 'b "q"', None), (None, None, 3)]
    for name, order in (("t1", rows), ("t2", rows[::-1])):
        common.rows_table(con, name, [("ts", "TIMESTAMPTZ"), ("s", "VARCHAR"), ("n", "BIGINT")], order)
    assert common.canonical_sha256(con, "t1") == common.canonical_sha256(con, "t2")
    common.rows_table(con, "t3", [("ts", "TIMESTAMPTZ"), ("s", "VARCHAR"), ("n", "BIGINT")],
                      [rows[0][:2] + (None,), *rows[1:]])  # explicit zero -> NULL must change the hash
    assert common.canonical_sha256(con, "t3") != common.canonical_sha256(con, "t1")

    first, _ = build_events(tmp_path, "work1")
    again, _ = build_events(tmp_path, "work2")
    assert first["tables"][0]["sha256"] == again["tables"][0]["sha256"]
    assert first["tables"][0]["rows"] == 3


def test_missing_interval_stays_missing_and_explicit_zero_survives(invipo_day, telraam_day):
    con = common.connect()
    got = dict(con.execute(f"SELECT strftime(interval_start, '%H:%M'), vehicles_per_hour FROM '{invipo_day}'")
               .fetchall())
    assert got == {"22:00": 60, "00:50": 0, "01:10": 12, "22:50": 6}  # no row (and no 0) for 01:00

    hours = {r[0][-5:]: r[1:] for r in con.execute(
        f"SELECT local_label, uptime, car, car_lft, car_rgt FROM '{telraam_day}'").fetchall()}
    assert hours["03:00"] == (0.0, None, None, None)
    assert hours["04:00"] == (1.0, 0.0, 0.0, 0.0)
    assert hours["05:00"] == (1.0, 10.0, 5.0, 5.0)


def test_exact_duplicate_events_are_flagged_not_dropped(tmp_path):
    _, con = build_events(tmp_path)
    got = con.execute("SELECT id, duplicate_of FROM events ORDER BY id").fetchall()
    assert got == [("a1", None), ("a2", "a1"), ("a3", None)]  # a3 differs only in position


def test_timestamps_stay_utc_and_map_to_europe_prague_days(invipo_day, telraam_day):
    assert common.prague_day_utc(date(2026, 10, 25)) == (datetime(2026, 10, 24, 22, tzinfo=UTC),
                                                         datetime(2026, 10, 25, 23, tzinfo=UTC))
    con = common.connect()
    con.execute("SET TimeZone = 'America/New_York'")  # a reader's session zone must not move the instants
    got = con.execute(f"""SELECT epoch(interval_start)::BIGINT, (interval_start AT TIME ZONE 'Europe/Prague')::DATE
                          FROM '{invipo_day}' ORDER BY 1""").fetchall()
    assert [datetime.fromtimestamp(e, UTC).isoformat() for e, _ in got] == [
        "2026-10-24T22:00:00+00:00", "2026-10-25T00:50:00+00:00", "2026-10-25T01:10:00+00:00",
        "2026-10-25T22:50:00+00:00"]
    assert {d for _, d in got} == {date(2026, 10, 25)}

    hour5 = con.execute(f"SELECT epoch(hour_start)::BIGINT FROM '{telraam_day}' WHERE local_label LIKE '% 05:00'")
    assert datetime.fromtimestamp(hour5.fetchone()[0], UTC) == datetime(2026, 11, 2, 4, tzinfo=UTC)  # CET
    to_utc = lambda s: telraam.local_to_utc(datetime.fromisoformat(s), PRAGUE)
    assert to_utc("2026-10-25 01:00") == (datetime(2026, 10, 24, 23, tzinfo=UTC), None)
    assert to_utc("2026-10-25 02:00") == (None, "ambiguous")
    assert to_utc("2026-03-29 02:00") == (None, "nonexistent")
    assert to_utc("2026-03-29 03:00") == (datetime(2026, 3, 29, 1, tzinfo=UTC), None)


class FakeResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


def test_resumed_download_does_not_refetch_cached_pages(tmp_path, monkeypatch):
    pages = [events_page(n, 3, [event(f"e{n}", f"udalost {n}")]) for n in (1, 2, 3)]
    calls, broken = [], {3}

    def fake_urlopen(req, timeout):
        n = json.loads(req.data)["page"]
        calls.append(n)
        if n in broken:
            raise HTTPError(req.full_url, 404, "gone", {}, io.BytesIO(b""))
        return FakeResponse(json.dumps(pages[n - 1]).encode())

    monkeypatch.setattr(common, "urlopen", fake_urlopen)
    raw = tmp_path / "raw"
    with pytest.raises(RuntimeError, match="HTTP 404"):
        events.archive(common.Client(raw, min_interval=0), common.connect(), tmp_path / "work")
    assert calls == [1, 2, 3]
    assert not (raw / "events/page_0003.json.gz").exists()

    calls.clear()
    broken.clear()
    entry = events.archive(common.Client(raw, min_interval=0), common.connect(), tmp_path / "work")
    assert calls == [3]
    assert entry["tables"][0]["rows"] == 3
    assert common.requests_summary(raw, "events")["requests"] == 3
