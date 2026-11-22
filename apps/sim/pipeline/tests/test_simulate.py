"""M5 workstream H on a tiny fixture: main road a -> m -> c (50 km/h), a slower detour d1 -> d2 (30 km/h) around m,
and a tram-only edge t. Trips from TAZ west (a) to TAZ east (c) every 30 s for three hours, none in the last two
minutes of each hour, so no vehicle is on the corridor when a closure starts. Offline; netconvert, duaIterate.py
and sumo (meso-LTM) run.
"""
import gzip
import json
import math
import os
import re
import shutil
import signal
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

import pytest

from bottleneck import BIN, run
from simulate import base, dayrun, scenario, serve

pytestmark = pytest.mark.sumo

FIX = Path(__file__).resolve().parent / "fixtures" / "simulate"
HEADWAY_S, QUIET_S, HOURS = 30, 120, 3
PER_HOUR = (3600 - QUIET_S) // HEADWAY_S  # departures per hour, all on a -> m -> c in the base
FREE_TRIP_S = 1500 / 13.89  # a + m + c at the speed limit
DETOUR_EXTRA_S = 2 * math.hypot(250, 300) / 8.33 - 500 / 13.89  # d1 + d2 instead of m


@pytest.fixture(scope="module")
def built(tmp_path_factory):
    d = tmp_path_factory.mktemp("sim")
    run([BIN / "netconvert", "-n", FIX / "net.nod.xml", "-e", FIX / "net.edg.xml", "--no-turnarounds",
         "-o", "net.net.xml"], d)
    demand = d / "demand"
    demand.mkdir()
    shutil.copy(FIX / "taz.xml", demand / "taz.xml")
    departs = [t for t in range(0, HOURS * 3600, HEADWAY_S) if t % 3600 < 3600 - QUIET_S]
    (demand / "trips.xml").write_text("<routes>\n" + "".join(
        f'    <trip id="t{i}" depart="{t}" fromTaz="west" toTaz="east"/>\n' for i, t in enumerate(departs))
                                      + "</routes>\n")
    base.build(d / "net.net.xml", FIX / "network.geojson", d / "base", d / "base.json", demand, max_iterations=3)
    return d, base.load(d / "base")


@pytest.fixture(scope="module")
def api(built, tmp_path_factory):
    service = serve.Service(built[1], cache=tmp_path_factory.mktemp("cache"))
    httpd = serve.server(service, port=0)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_address[1]}/api/scenario"
    httpd.shutdown()


def call(url, body=None):
    data = body if isinstance(body, bytes) or body is None else json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method="POST" if data is not None else "GET",
                                 headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


def test_stopped_edge_without_travel_time_keeps_its_wait_and_zero_speed(tmp_path):
    path = tmp_path / "hourly.xml"
    path.write_text('<meandata><interval begin="21600"><edge id="stopped" sampledSeconds="900" '
                    'speed="0.00" left="3"/></interval></meandata>')
    assert base.hourly(path, ["stopped"], [6]) == ([[0]], [[0.0]], [[None]], [0.2])


def test_base_json_matches_the_contract(built):
    d, _ = built
    out = json.loads((d / "base.json").read_text())
    ids = [f["properties"]["id"] for f in json.loads((FIX / "network.geojson").read_text())["features"]]
    assert set(out) == {"meta", "edges", "flow", "speed", "freeSpeed", "kpi"}
    assert set(out["meta"]) == {"sumo", "model", "demand", "calibrated", "hours", "runId", "netSha256"}
    assert out["meta"]["demand"] == "prior" and out["meta"]["calibrated"] is False
    assert out["meta"]["hours"] == list(range(24))
    assert out["edges"] == ids
    flow = dict(zip(ids, out["flow"]))
    speed = dict(zip(ids, out["speed"]))
    assert all(len(row) == 24 and all(type(x) is int for x in row) for row in out["flow"])
    assert flow["m"] == [PER_HOUR] * HOURS + [0] * (24 - HOURS)
    assert flow["d1"] == [0] * 24 and speed["d1"] == [None] * 24  # no traffic: flow 0, speed null
    assert all(0 < s <= 50.1 for s in speed["m"][:HOURS]) and speed["m"][HOURS:] == [None] * (24 - HOURS)
    assert dict(zip(ids, out["freeSpeed"]))["d1"] == pytest.approx(30, abs=0.1)
    kpi = out["kpi"]
    assert kpi["trips"] == PER_HOUR * HOURS and kpi["unfinished"] == 0 and len(kpi["vehHours"]) == 24
    assert sum(kpi["vehHours"]) == pytest.approx(PER_HOUR * HOURS * FREE_TRIP_S / 3600, rel=0.1)


def test_closing_an_edge_moves_its_window_traffic_to_the_detour(built):
    d, b = built
    res = scenario.run(b, ["m"], (1, 2), work=d / "run")
    i = b["edges"]["index"]
    assert res["meta"]["hours"] == [1]
    assert res["flow"][i["m"]] == [0]
    assert res["flow"][i["d1"]] == [PER_HOUR] and res["flow"][i["d2"]] == [PER_HOUR]
    # paired base (same vehicles, no closure) keeps everyone on m
    assert res["delta"]["flow"][i["m"]] == [-PER_HOUR] and res["delta"]["flow"][i["d1"]] == [PER_HOUR]
    assert res["kpi"]["trips"] == 2 * PER_HOUR  # warm-up hour 0 + window hour 1
    assert res["delta"]["unfinished"] == 0
    assert res["delta"]["vehHours"] == pytest.approx(PER_HOUR * DETOUR_EXTRA_S / 3600, rel=0.2)
    top = {a["edge"]: a for a in res["delta"]["affected"]}
    assert set(top) == {"m", "d1", "d2"}
    assert top["m"]["name"] == "Hlavní" and top["m"]["dFlow"] == -PER_HOUR and top["d1"]["name"] == "Objízdná"


def test_closing_an_edge_nobody_uses_changes_nothing(built, tmp_path, monkeypatch):
    _, b = built
    legs = {}
    simulate = scenario.simulate

    def track(base, d, route_files, additional, *args):
        legs[d.name] = ([Path(f).read_text() for f in route_files], len(additional), args[-1])
        return simulate(base, d, route_files, additional, *args)

    monkeypatch.setattr(scenario, "simulate", track)
    res = scenario.run(b, ["d1"], (1, 2), cache=tmp_path)
    assert res["delta"]["flow"] == [[0]] * len(b["edges"]["ids"])
    assert res["delta"]["vehHours"] == 0 and res["delta"]["unfinished"] == 0 and res["delta"]["affected"] == []
    assert res["report"]["closedEdgeFlow"] == {"d1": [0]} and res["report"]["exposure"] == {"d1": [0]}
    # the legs differ only by the closure's rerouter: same route files (as split by hour), same travel times
    routes, closure_add, weights = legs["closure"]
    assert legs["base"] == (routes, 0, weights) and closure_add == 1 and len(routes) == 3 and weights


def test_cache_key_ignores_edge_order_and_changes_with_window_and_base():
    k = scenario.key(["e2", "e1"], (6, 10), "run1")
    assert k == scenario.key(["e1", "e2"], (6, 10), "run1") == scenario.key(["e1", "e2", "e1"], (6, 10), "run1")
    assert k != scenario.key(["e1", "e2"], (6, 9), "run1")
    assert k != scenario.key(["e1", "e2"], (6, 10), "run2")
    assert k != scenario.key(["e1"], (6, 10), "run1")



def test_only_the_exact_window_reuses_a_paired_run_after_reload(built, tmp_path, monkeypatch):
    _, b = built
    reference = scenario.run(b, ["m"], (1, 2), cache=tmp_path / "reference")
    cache = tmp_path / "shared"
    scenario.run(b, ["a"], (1, 2), cache=cache)  # another closure, including dropped departures
    reloaded = base.load(b["dir"])
    legs = []
    simulate = scenario.simulate

    def track(base, d, *args):
        legs.append(d.name)
        return simulate(base, d, *args)

    monkeypatch.setattr(scenario, "simulate", track)
    reused = scenario.run(reloaded, ["m"], (1, 2), cache=cache)
    assert legs == ["closure"]
    for result in (reused, reference):
        for k in ("simulationS", "runtimeS", "timings"):
            del result["report"][k]
    assert reused == reference
    legs.clear()
    scenario.run(reloaded, ["m"], (0, 2), cache=cache)
    assert sorted(legs) == ["base", "closure"]


@pytest.mark.parametrize("changed,before,after", [
    ("net.net.xml", 'speed="13.89"', 'speed="10.00"'),
    ("routes/h00.rou.xml", 'edges="a m c"', 'edges="a d1 d2 c"'),
    ("routes/vtypes.xml", "</routes>", '<vType id="DEFAULT_VEHTYPE" maxSpeed="10"/></routes>'),
    ("edges.json", '"Hlavní"', '"Test"'),
])
def test_changed_base_artifacts_invalidate_the_namespace(built, tmp_path, changed, before, after):
    _, b = built
    snap = shutil.copytree(b["dir"], tmp_path / "base", ignore=shutil.ignore_patterns("dua"))
    artifact = snap / changed
    original = artifact.read_text()
    assert before in original
    artifact.write_text(original.replace(before, after, 1))
    revised = base.load(snap)
    assert b["runId"] == revised["runId"]
    assert scenario.namespace(b) != scenario.namespace(revised)


def test_changed_weights_cannot_reuse_old_splits_pairs_or_results(built, tmp_path):
    _, b = built
    snap = shutil.copytree(b["dir"], tmp_path / "base", ignore=shutil.ignore_patterns("dua"))
    cache = tmp_path / "cache"
    original = scenario.run(base.load(snap), ["m"], (0, 1), cache=cache)
    old_dir = cache / scenario.namespace(b)
    scenario.store(original, old_dir)
    # Same runId and filename, different final DUA costs.
    source = snap / "weights.xml.gz"
    contents = gzip.decompress(source.read_bytes())
    revised, n = re.subn(rb' traveltime="[^"]+"', b' traveltime="123.45"', contents, count=1)
    assert n == 1
    source.write_bytes(gzip.compress(revised))
    service = serve.Service(base.load(snap), cache=cache)
    assert service.status(original["id"]) is None
    out = scenario.run(service.base, ["m"], (0, 1), cache=cache)
    assert out["id"] != original["id"] and out["report"]["timings"]["controlSumoS"] is not None
    assert b'traveltime="123.45"' in (service.cache / "weights" / "h00.xml").read_bytes()
    assert b'traveltime="123.45"' not in (old_dir / "weights" / "h00.xml").read_bytes()


@pytest.mark.parametrize("setting", ["CACHE_VERSION", "WARMUP_H", "SEED"])
def test_version_or_engine_settings_change_the_namespace(built, monkeypatch, setting):
    b = built[1]
    original = scenario.namespace(b)
    monkeypatch.setattr(scenario, setting, getattr(scenario, setting) + 1)
    assert scenario.namespace(b) != original


def test_failure_is_not_published_and_same_job_can_retry(built, tmp_path, monkeypatch):
    service = serve.Service(built[1], cache=tmp_path)
    body = {"closed": ["m"], "window": [1, 2]}

    def terminal():
        job = service.submit(body)
        assert not job["cached"]
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            state = service.status(job["id"])
            if state["status"] not in ("queued", "running"):
                return state
            time.sleep(0.02)
        pytest.fail("job did not finish")

    def fail(*args):
        raise RuntimeError("reduction failed")

    with monkeypatch.context() as m:
        m.setattr(scenario, "affected", fail)
        state = terminal()
        assert state["status"] == "error" and "reduction failed" in state["error"]
        assert {p.name for p in service.cache.iterdir()} == {"weights"}
    done = terminal()
    assert done["id"] == state["id"] and done["status"] == "done"
    restarted = serve.Service(base.load(built[1]["dir"]), cache=tmp_path)
    assert restarted.submit(body) == {"id": done["id"], "status": "done", "cached": True}
    assert json.loads(restarted.status(done["id"], encoded=True)) == {**done, "cached": True}


def test_interrupted_weights_input_does_not_publish_a_partial_split(built, tmp_path):
    source = (built[1]["dir"] / "weights.xml.gz").read_bytes()
    (tmp_path / "weights.xml.gz").write_bytes(source[:-8])  # missing gzip trailer
    cache = tmp_path / "cache"
    cache.mkdir()
    with pytest.raises(EOFError):
        scenario.weights({"dir": tmp_path}, (0, 1), cache)
    assert not list(cache.iterdir())


def test_failed_json_publication_preserves_previous_file(tmp_path):
    scenario.store({"id": "ok", "flow": [1]}, tmp_path)
    with pytest.raises(TypeError):
        scenario.store({"id": "ok", "flow": object()}, tmp_path)
    assert list(tmp_path.iterdir()) == [tmp_path / "ok.json"]
    assert json.loads((tmp_path / "ok.json").read_bytes()) == {"id": "ok", "flow": [1]}


def test_api_runs_a_scenario_once_and_then_serves_it_from_the_cache(built, api):
    code, job = call(api, {"closed": ["m"], "window": [0, 1]})
    assert code == 202 and job["status"] in ("queued", "running") and job["cached"] is False
    deadline = time.time() + 60
    while (state := call(f"{api}/{job['id']}")[1])["status"] in ("queued", "running") and time.time() < deadline:
        assert 0 <= state["progress"] <= 1
        time.sleep(0.1)
    assert state["status"] == "done" and state["progress"] == 1
    assert state["flow"][built[1]["edges"]["index"]["m"]] == [0] and state["meta"]["hours"] == [0]
    code, again = call(api, {"closed": ["m", "m"], "window": [0, 1]})
    assert (code, again) == (200, {"id": job["id"], "status": "done", "cached": True})
    assert call(f"{api}/{'0' * 16}")[0] == 404


@pytest.mark.parametrize("body, message", [
    ({"closed": ["nope"], "window": [6, 10]}, "Neznámý úsek: nope."),
    ({"closed": [], "window": [6, 10]}, "Není vybrán žádný uzavřený úsek."),
    ({"closed": ["t"], "window": [6, 10]}, "Úsek není určen pro auta: t."),
    ({"closed": "m", "window": [6, 10]}, "Pole closed musí být seznam ID úseků."),
    ({"closed": ["m"], "window": [10, 10]}, "Neplatné časové okno"),
    ({"closed": ["m"], "window": [-1, 3]}, "Neplatné časové okno"),
    ({"closed": ["m"], "window": [20, 25]}, "Neplatné časové okno"),
    ({"closed": ["m"], "window": [6.5, 10]}, "Neplatné časové okno"),
    ({"closed": ["m"]}, "Neplatné časové okno"),
    (b"{not json", "Požadavek není platný JSON."),
])
def test_api_rejects_invalid_requests_with_a_czech_400(api, body, message):
    code, out = call(api, body)
    assert code == 400 and out["error"].startswith(message)



# --- day-run engine (CONTRACT.md) -----------------------------------------------------------------------------------

PIPELINE = Path(__file__).resolve().parent.parent


def day_run(built, cache, subject=None, background=()):
    events = []
    spec = {"day_type": "wd", "subject": subject, "background": list(background)}
    done = dayrun.execute(spec, base_root=built[0], cache_root=cache, emit=events.append)
    return json.loads(Path(done["path"]).read_text()), events


def test_activity_periods_split_where_any_closure_starts_or_ends():
    closures = [{"edges": ["a"], "window": [0, 7200]}, {"edges": ["b", "a"], "window": [3600, 86400]}]
    # equal adjacent sets merge; a closure open at midnight stays closed through the drain
    assert dayrun.periods(closures) == [(0, 3600, ["a"]), (3600, dayrun.END_S, ["a", "b"])]
    assert dayrun.periods([{"edges": ["a"], "window": [0, 3600]}, {"edges": ["a"], "window": [3600, 7200]}]) == [
        (0, 7200, ["a"])]


def test_day_run_subject_nobody_uses_changes_nothing_beside_a_background_closure(built, tmp_path):
    _, b = built
    i = b["edges"]["index"]
    res, events = day_run(built, tmp_path, subject={"id": "s", "edges": ["d1"], "window": [5 * 3600, 86400]},
                          background=[{"id": "bg", "edges": ["m"], "window": [3600, 7200]}])
    assert res["kind"] == "closure" and res["meta"]["hours"] == list(range(24))
    assert res["flow"][i["m"]][:4] == [PER_HOUR, 0, PER_HOUR, 0]  # the background closure acts in both runs
    assert res["flow"][i["d1"]][:3] == [0, PER_HOUR, 0]
    assert res["delta"]["flow"] == [[0] * 24] * len(b["edges"]["ids"])
    assert res["delta"]["vehHours"] == 0 and res["delta"]["affected"] == [] and res["delta"]["streets"] == []
    r = res["report"]
    assert r["lost"] == 0 and r["teleports"]["extra"] == 0
    assert r["exposure"] == {"hours": list(range(5, 24)), "byEdge": {"d1": [0] * 19}, "vehicles": 0}
    assert r["flags"] == {"lostTrips": False, "noExposure": True}
    progress = [e["progress"] for e in events if e["event"] == "progress"]
    assert progress == sorted(progress) and progress[-1] == 1.0
    day = json.loads((tmp_path / res["meta"]["namespace"] / f"{res['meta']['controlKey']}.json").read_text())
    assert day["kind"] == "day" and "delta" not in day and day["flow"] == res["flow"]


def test_two_closures_of_one_edge_in_one_rerouter_each_act_in_their_window(built, tmp_path):
    _, b = built
    i = b["edges"]["index"]
    res, _ = day_run(built, tmp_path, subject={"edges": ["m"], "window": [0, 3600]},
                     background=[{"edges": ["m"], "window": [7200, 10800]}])
    assert res["flow"][i["m"]][:3] == [0, PER_HOUR, 0]
    assert res["delta"]["flow"][i["m"]][:3] == [-PER_HOUR, 0, 0]
    assert res["delta"]["flow"][i["d1"]][:3] == [PER_HOUR, 0, 0]
    assert res["delta"]["vehHours"] == pytest.approx(PER_HOUR * DETOUR_EXTRA_S / 3600, rel=0.2)
    assert res["report"]["lost"] == 0 and res["report"]["exposure"]["byEdge"] == {"m": [PER_HOUR]}
    assert res["delta"]["streets"][0] == {"name": "Hlavní", "edge": "m", "dFlow": -PER_HOUR}
    assert not res["report"]["flags"]["lostTrips"] and not res["report"]["flags"]["noExposure"]


def test_trips_lost_to_the_closure_replace_the_kpi(built, tmp_path):
    res, _ = day_run(built, tmp_path, subject={"edges": ["a"], "window": [3600, 7200]})
    r = res["report"]
    assert r["departOnClosed"] == PER_HOUR and r["lost"] == PER_HOUR and r["inserted"] == 2 * PER_HOUR
    assert r["lostVehH"] == pytest.approx(PER_HOUR * FREE_TRIP_S / 3600, rel=0.1)
    assert res["delta"]["vehHours"] == 0  # matched vehicles only: the lost trips are no "saving"
    assert r["flags"]["lostTrips"] is True


@pytest.mark.parametrize("spec, message", [
    ({"day_type": "mon"}, "Neznámý typ dne"),
    ({"day_type": "wd", "subject": {"edges": ["nope"], "window": [0, 3600]}}, "Neznámý úsek: nope"),
    ({"day_type": "wd", "subject": {"edges": ["t"], "window": [0, 3600]}}, "Úsek není určen pro auta: t"),
    ({"day_type": "wd", "subject": {"edges": [], "window": [0, 3600]}}, "Pole edges"),
    ({"day_type": "wd", "subject": {"edges": ["m"], "window": [3600, 3600]}}, "Neplatné časové okno"),
    ({"day_type": "wd", "subject": {"edges": ["m"], "window": [0, 86401]}}, "Neplatné časové okno"),
    ({"day_type": "wd", "background": [{"edges": ["m"], "window": [0.5, 10]}]}, "Neplatné časové okno"),
    ({"day_type": "sat"}, "Základní model pro sobotu zatím není k dispozici."),
])
def test_cli_rejects_invalid_specs_with_a_czech_error_event(built, tmp_path, spec, message):
    p = cli(built, tmp_path, spec)
    out = [json.loads(line) for line in p.stdout.decode().splitlines()]
    assert p.returncode == 2 and len(out) == 1 and out[0]["event"] == "error"
    assert out[0]["message"].startswith(message)


def cli(built, tmp_path, spec, popen=False):
    f = tmp_path / "spec.json"
    f.write_text(json.dumps(spec))
    cmd = [sys.executable, "-m", "simulate", "run", "--spec", str(f), "--progress", "jsonl",
           "--base-root", str(built[0]), "--cache-dir", str(tmp_path / "cache")]
    if popen:
        return subprocess.Popen(cmd, cwd=PIPELINE, stdout=subprocess.PIPE, start_new_session=True)
    return subprocess.run(cmd, cwd=PIPELINE, capture_output=True, timeout=300)


def test_cli_runs_once_then_answers_from_the_cache(built, tmp_path):
    spec = {"day_type": "wd", "subject": {"edges": ["m"], "window": [3600, 7200]}}
    p = cli(built, tmp_path, spec)
    out = [json.loads(line) for line in p.stdout.decode().splitlines()]
    assert p.returncode == 0 and {e["event"] for e in out[:-1]} == {"progress"}
    done = out[-1]
    assert done["event"] == "done" and done["cached"] is False and Path(done["path"]).is_file()
    again = cli(built, tmp_path, spec)
    assert [json.loads(line) for line in again.stdout.decode().splitlines()] == [{**done, "cached": True}]


def test_cancel_stops_the_run_and_leaves_no_scratch_or_result(built, tmp_path):
    p = cli(built, tmp_path, {"day_type": "wd", "subject": {"edges": ["m"], "window": [3600, 7200]}}, popen=True)
    first = json.loads(p.stdout.readline())
    assert first["event"] == "progress"
    os.killpg(p.pid, signal.SIGTERM)
    assert p.wait(timeout=30) == 128 + signal.SIGTERM
    ns = next((tmp_path / "cache").iterdir())
    assert [str(p) for p in (ns / "tmp").rglob("*")] == []
    assert not [f for f in ns.iterdir() if f.suffix == ".json"]



# --- detour snapping ----------------------------------------------------------------------------------------------

NODES = {"n0": (0, 0), "n1": (500, 0), "n2": (1000, 0), "n3": (1500, 0), "n4": (750, 300)}
EDGES = {"a": ("n0", "n1"), "c": ("n2", "n3"), "d1": ("n1", "n4"), "d2": ("n4", "n2"), "m": ("n1", "n2"),
         "t": ("n0", "n3")}


def lonlat(node):
    from sensors.net import Net
    plane = Net({}, {})
    x, y = NODES[node]
    return list(plane.lonlat(x, y))


@pytest.fixture(scope="module")
def geo(tmp_path_factory):
    features = [{"type": "Feature", "geometry": {"type": "LineString", "coordinates": [lonlat(a), lonlat(b)]},
                 "properties": {"id": e, "name": n, "passenger": e != "t"}}
                for e, (a, b), n in ((e, EDGES[e], f["properties"]["name"]) for f in json.loads(
                    (FIX / "network.geojson").read_text())["features"] for e in [f["properties"]["id"]])]
    path = tmp_path_factory.mktemp("geo") / "network.geojson"
    path.write_text(json.dumps({"type": "FeatureCollection", "features": features}))
    return path


def snap_cli(built, tmp_path, geo, body):
    f = tmp_path / "coords.json"
    f.write_text(json.dumps(body))
    p = subprocess.run([sys.executable, "-m", "simulate", "snap", "--coords", str(f), "--base-root", str(built[0]),
                        "--cache-dir", str(tmp_path / "cache"), "--geojson", str(geo)],
                       cwd=PIPELINE, capture_output=True, timeout=60)
    lines = p.stdout.decode().splitlines()
    assert len(lines) == 1, p.stderr.decode()
    return p.returncode, json.loads(lines[0])


def test_detour_snaps_to_its_directed_edges_and_reports_the_largest_increase(built, tmp_path, geo):
    res, _ = day_run(built, tmp_path / "cache", subject={"edges": ["m"], "window": [3600, 7200]})
    code, out = snap_cli(built, tmp_path, geo, {"day_type": "wd", "coords": [lonlat("n1"), lonlat("n4"), lonlat("n2")],
                                                 "result_key": res["key"]})
    assert code == 0
    assert [e["id"] for e in out["edges"]] == ["d1", "d2"] and out["matched_share"] == 1.0
    assert out["edges"][0]["name"] == "Objízdná" and out["edges"][0]["length_m"] == pytest.approx(390.5, abs=1)
    assert out["max_delta_flow"]["value"] == PER_HOUR and out["max_delta_flow"]["hour"] == 1
    # the same street driven the other way matches nothing: no edge runs n2 -> n4 -> n1
    code, back = snap_cli(built, tmp_path, geo, {"day_type": "wd", "coords": [lonlat("n2"), lonlat("n4"), lonlat("n1")],
                                                  "result_key": res["key"]})
    assert (code, back) == (0, {"edges": [], "matched_share": 0.0, "max_delta_flow": None})
    # mostly off the network: edges listed, but no "+N voz/h"
    far = [lonlat("n1"), lonlat("n4"), list(Net_far())]
    code, part = snap_cli(built, tmp_path, geo, {"day_type": "wd", "coords": far, "result_key": res["key"]})
    assert part["edges"][0]["id"] == "d1" and part["matched_share"] < 0.8 and part["max_delta_flow"] is None


def Net_far():
    from sensors.net import Net
    return Net({}, {}).lonlat(750, 5000)


@pytest.mark.parametrize("body, message", [
    ({"day_type": "wd", "coords": [[17.25, 49.59]]}, "Pole coords"),
    ({"day_type": "wd", "coords": [[17.25, 49.59], [17.26, "x"]]}, "Pole coords"),
    ({"day_type": "wd", "coords": [[17.25, 49.59], [17.26, 49.59]], "hours": [24]}, "Pole hours"),
    ({"day_type": "wd", "coords": [[17.25, 49.59], [17.26, 49.59]], "result_key": "0" * 16}, "Výsledek simulace nenalezen"),
])
def test_snap_rejects_bad_input_in_czech(built, tmp_path, geo, body, message):
    code, out = snap_cli(built, tmp_path, geo, body)
    assert code == 2 and out["event"] == "error" and out["message"].startswith(message)



@pytest.mark.parametrize("lost, lost_h, delta_h, extra, exposed, expected", [
    (0, 0.0, 100.0, 0, 1000, {"lostTrips": False, "noExposure": False}),
    (5, 9.9, 100.0, 0, 1000, {"lostTrips": False, "noExposure": False}),
    (5, 10.0, -100.0, 0, 1000, {"lostTrips": True, "noExposure": False}),  # 10 % of |Δ|, also for a "saving"
    (0, 0.0, 100.0, 9, 1000, {"lostTrips": False, "noExposure": False}),
    (0, 0.0, 100.0, 10, 1000, {"lostTrips": True, "noExposure": False}),
    (0, 0.0, -36329.4, -3867, 16305, {"lostTrips": True, "noExposure": False}),  # subject dissolves a control jam
    (0, 0.0, 0.0, 0, 0, {"lostTrips": False, "noExposure": True}),
])
def test_warning_thresholds(lost, lost_h, delta_h, extra, exposed, expected):
    assert dayrun.flags(lost, lost_h, delta_h, extra, exposed) == expected



def test_namespace_names_the_engine_identity_per_day_type(built, tmp_path):
    p = subprocess.run([sys.executable, "-m", "simulate", "namespace", "--base-root", str(built[0])], cwd=PIPELINE,
                       capture_output=True, timeout=60)
    out = json.loads(p.stdout)
    assert out == {"cacheVersion": dayrun.CACHE_VERSION, "wd": dayrun.namespace(dayrun.load_base(built[0], "wd")),
                   "sat": None, "sun": None}



def test_every_traffic_light_is_off_at_night_only(tmp_path):
    net = tmp_path / "net.net.xml"
    net.write_text('<net><tlLogic id="j2" type="actuated" programID="0"/><tlLogic id="j1" type="static" programID="0"/>'
                   '<tlLogic id="j1" type="static" programID="1"/></net>')
    import xml.etree.ElementTree as ET
    root = ET.parse(dayrun.night_signals(net, tmp_path)).getroot()
    assert [(s.get("time"), s.get("to")) for s in root.find("WAUT")] == [("0", "off"), ("18000", "0"), ("82800", "off")]
    assert [j.get("junctionID") for j in root.iter("wautJunction")] == ["j1", "j2"]
    (tmp_path / "plain.net.xml").write_text("<net/>")
    assert dayrun.night_signals(tmp_path / "plain.net.xml", tmp_path) is None
