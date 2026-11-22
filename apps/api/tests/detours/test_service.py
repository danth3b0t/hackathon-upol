import threading
from typing import Any, cast

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from planner_api import errors
from planner_api.detours import api as router_mod
from planner_api.detours import service as svc
from planner_api.detours.closure import PROFILE_VERSION, Piece, key


def piece(i):
    return [Piece(((17.0 + i / 1000, 49.0), (17.0 + i / 1000, 49.001)), f"p{i}", True)]


@pytest.fixture
def fake(monkeypatch, tmp_path):
    """Service whose compute blocks until released, recording the order of computed keys."""
    order, gate = [], threading.Event()

    def compute(pieces, router, progress=None):
        gate.wait(5)
        order.append(key(pieces))
        status = "error" if pieces[0].name == "err" else "ok"
        return {
            "key": key(pieces),
            "cached": False,
            "computedAt": "2026-11-22T00:00:00.000Z",
            "profileVersion": PROFILE_VERSION,
            "legs": [{"results": {"car": {"status": status}}}],
            "attribution": "x",
        }

    monkeypatch.setattr(svc, "compute", compute)
    s = svc.DetourService(router=cast(Any, object()), cache_dir=tmp_path)
    return s, order, gate


def test_priority_dedupe_and_supersede(fake):
    s, order, gate = fake
    s.start()
    _, running = s.submit(piece(0), "backfill", "a")  # occupies the worker
    for _ in range(50):
        if running.status == "running":
            break
        threading.Event().wait(0.02)
    s.submit(piece(1), "backfill", "b")
    s.submit(piece(2), "draft", "a")
    _, j3 = s.submit(piece(3), "draft", "a")  # supersedes piece 2 (same session, not started)
    s.submit(piece(4), "waiting", "c")
    _, again = s.submit(piece(3), "draft", "z")  # dedupe: same job
    assert again is j3
    assert s.status(key(piece(2)))["status"] == "dropped"
    assert s.status(key(piece(1)))["queuePosition"] == 3  # running + waiting + draft ahead
    gate.set()
    assert s.wait(key(piece(1)), 5)["cached"] is True
    s.stop()
    assert order == [key(piece(i)) for i in (0, 4, 3, 1)]


def test_errors_are_not_cached_and_reported(fake):
    s, _, gate = fake
    gate.set()
    _, job = s.submit([Piece(((17.0, 49.0), (17.0, 49.001)), "err")], "waiting")
    s.run(s._next())
    assert job.status == "error" and s.cached(job.key) is None
    assert s.error_result(job.key)["legs"][0]["results"]["car"]["status"] == "error"


def test_per_session_cap(fake):
    s, _, _ = fake
    for i in range(svc.MAX_PENDING_PER_SESSION):
        s.submit(piece(i), "waiting", "a")
    with pytest.raises(svc.TooManyJobs):
        s.submit(piece(99), "waiting", "a")
    s.submit(piece(99), "waiting", "b")  # other sessions unaffected
    s.submit(piece(98), "backfill", "a")  # backfill is not capped


def test_http_contract(fake, monkeypatch):
    s, _, gate = fake
    monkeypatch.setattr(router_mod, "service", s)
    app = FastAPI()
    errors.install(app)
    app.include_router(router_mod.router)
    c = TestClient(app)
    body = {"closure": {"segments": [{"coords": [[17.1, 49.0], [17.1, 49.001]], "oneway": True}]}}
    assert c.post("/api/detours", json={"closure": {"segments": []}}).status_code == 400
    assert c.post("/api/detours", json={"edges": ["nope"]}).status_code == 400
    assert c.post("/api/detours", content=b"{bad").status_code in (400, 422)
    r = c.post("/api/detours", json=body)
    assert r.status_code == 202 and r.json()["status"] in ("queued", "running")  # submit starts the worker
    k = r.json()["key"]
    assert c.get(f"/api/detours/{k}").status_code == 202
    gate.set()
    assert s.wait(k, 5) is not None
    s.stop()
    r = c.get(f"/api/detours/{k}")
    assert r.status_code == 200 and r.json()["cached"] is True
    assert c.post("/api/detours", json=body).status_code == 200
    assert c.get("/api/detours/ffffffffffffffff").status_code == 404
    assert c.get("/api/detours/xyz").status_code == 400


def test_app_serves_committed_cache(client, closures):
    # Tylova from the spec, committed in apps/api/detour-cache (offline demo fallback)
    r = client.get(f"/api/detours/{key(closures['tylova'])}")
    assert r.status_code == 200
    body = r.json()
    assert body["cached"] is True and body["legs"][0]["direction"] == "západ"
    assert body["legs"][0]["results"]["car"]["detour"]["coords"]
    assert body["attribution"].startswith("© OpenStreetMap")
