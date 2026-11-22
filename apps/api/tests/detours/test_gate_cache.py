import itertools
import threading
import time

import httpx
import pytest

from planner_api.detours import cache
from planner_api.detours.closure import PROFILE_VERSION
from planner_api.detours.valhalla import Gate, NoRoute, RouterError, Valhalla


def test_gate_spaces_calls_across_threads_and_instances(tmp_path):
    lock = tmp_path / "v.lock"
    gates = [Gate(0.3, lock), Gate(0.3, lock)]  # second instance stands in for another process (same file lock)
    starts = []

    def call(g):
        g.run(lambda: starts.append(time.time()))

    ts = [threading.Thread(target=call, args=(gates[i % 2],)) for i in range(4)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    starts.sort()
    assert all(b - a >= 0.29 for a, b in itertools.pairwise(starts))


def _client(handler):
    return httpx.Client(transport=httpx.MockTransport(handler))


def test_no_route_and_retry(tmp_path):
    calls = []

    def handler(req):
        calls.append(1)
        if len(calls) == 1:
            return httpx.Response(429)
        return httpx.Response(400, json={"error_code": 442, "error": "No path could be found"})

    v = Valhalla("http://x", Gate(0, tmp_path / "l"), _client(handler), backoff_s=0)
    with pytest.raises(NoRoute):
        v.route([{"lon": 0, "lat": 0}], "car")
    assert len(calls) == 2


def test_persistent_5xx_is_router_error(tmp_path):
    v = Valhalla("http://x", Gate(0, tmp_path / "l"), _client(lambda r: httpx.Response(503)), retries=1, backoff_s=0)
    with pytest.raises(RouterError):
        v.route([], "car")


def test_presets_are_sent(tmp_path):
    seen = {}

    def handler(req):
        import json

        seen.update(json.loads(req.content))
        return httpx.Response(200, json={"trip": {}})

    Valhalla("http://x", Gate(0, tmp_path / "l"), _client(handler)).route([], "mhd", [[[0, 0]]])
    assert seen["costing"] == "bus" and seen["costing_options"]["bus"]["height"] == 3.2
    assert seen["exclude_polygons"] == [[[0, 0]]]


def _result(status):
    return {
        "key": "0123456789abcdef",
        "profileVersion": PROFILE_VERSION,
        "legs": [{"results": {"car": {"status": status}}}],
    }


def test_cache_never_stores_errors(tmp_path):
    assert not cache.put(_result("error"), tmp_path)
    assert cache.get("0123456789abcdef", tmp_path) is None
    assert cache.put(_result("cut-off"), tmp_path)
    hit = cache.get("0123456789abcdef", tmp_path)
    assert hit is not None and hit["cached"] is True


def test_cache_rejects_path_tricks(tmp_path):
    with pytest.raises(ValueError):
        cache.path("../../etc/passwd", tmp_path)
