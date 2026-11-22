import sys
import time

import pytest
from conftest import by_title, login
from fastapi.testclient import TestClient
from test_impact import wait_done

from planner_api.main import create_app
from planner_api.settings import Settings
from planner_api.snap import Snapper

# Stands in for `simulate snap`: echoes what it got so the test can check the spec the API sent.
SCRIPT = r"""
import json, sys, pathlib
spec = json.load(open(sys.argv[sys.argv.index("--coords") + 1]))
calls = pathlib.Path(sys.argv[-1])
calls.write_text((calls.read_text() if calls.exists() else "") + json.dumps(spec) + chr(10))
if spec["coords"][0][0] == 0:
    print(json.dumps({"event": "error", "code": "invalid_spec", "message": "Neplatná trasa."}))
    sys.exit(2)
hit = spec["coords"][0][0] > 17
print(json.dumps({
    "edges": [{"id": "1368631674", "name": "Švermova", "length_m": 120.5}],
    "matched_share": 0.93,
    "max_delta_flow": {"edge": "1368631674", "name": "Švermova", "hour": 7, "value": 140} if hit else None,
}))
"""


class ScriptSnapper(Snapper):
    def __init__(self, calls):
        super().__init__(sim_dir=calls.parent)
        self.calls = calls

    def command(self, spec_path):
        return [sys.executable, "-c", SCRIPT, "--coords", str(spec_path), str(self.calls)]


@pytest.fixture
def snap_client(tmp_path, network, runner):
    settings = Settings(env="test", db_path=tmp_path / "app.db", cache_dir=tmp_path / "cache", demo_login=True)
    snapper = ScriptSnapper(tmp_path / "calls.jsonl")
    with TestClient(create_app(settings, runner=runner, network=network, snapper=snapper)) as c:
        yield c, snapper


def test_busiest_street_on_detour(snap_client):
    client, snapper = snap_client
    login(client, "jana-dvorakova")
    cid = by_title(client, "Hodolanská")["id"]
    job = wait_done(client, client.post(f"/api/closures/{cid}/impact", json={"focus_date": "2027-05-10"}).json()["id"])
    key = job["groups"][0]["key"]
    route = {"coords": [[17.28, 49.59], [17.281, 49.591]]}

    r = client.post(f"/api/impact-runs/{key}/detour-load", json=route)
    assert r.status_code == 200, r.text
    assert r.json()["busiest_street"] == {"name": "Švermova", "edge": "1368631674", "hour": 7, "d_flow": 140}
    sent = snapper.calls.read_text().splitlines()
    assert len(sent) == 1 and '"day_type": "wd"' in sent[0] and f'"result_key": "{key}"' in sent[0]

    assert client.post(f"/api/impact-runs/{key}/detour-load", json=route).status_code == 200
    assert len(snapper.calls.read_text().splitlines()) == 1  # cached

    none = client.post(f"/api/impact-runs/{key}/detour-load", json={"coords": [[16.0, 49.0], [16.1, 49.1]]})
    assert none.json()["busiest_street"] is None and none.json()["matched_share"] == 0.93

    bad = client.post(f"/api/impact-runs/{key}/detour-load", json={"coords": [[0, 0], [0, 1]]})
    assert bad.status_code == 422 and bad.json()["code"] == "invalid_route"
    assert client.post(f"/api/impact-runs/{key}/detour-load", json={"coords": [[17.0, 49.0]]}).status_code == 422
    assert client.post("/api/impact-runs/nope/detour-load", json=route).status_code == 404


def test_day_state_run_is_not_a_detour_target(snap_client):
    client, _ = snap_client
    client.post("/api/day-runs", json={"date": "2027-05-03"})
    end = time.monotonic() + 5
    while (s := client.get("/api/day-state", params={"date": "2027-05-03"}).json())["run_status"] != "done":
        assert time.monotonic() < end
        time.sleep(0.02)
    r = client.post(f"/api/impact-runs/{s['run_key']}/detour-load", json={"coords": [[17.28, 49.59], [17.281, 49.591]]})
    assert r.status_code == 422 and r.json()["code"] == "not_closure_run"
