"""Spec §8 acceptance tests against the public Valhalla server (≈ 90 s, gated). Run: DETOUR_LIVE=1 pytest -m live."""

import pytest

from planner_api.detours import edges
from planner_api.detours.method import compute

pytestmark = pytest.mark.live


def leg_results(res):
    return [{c: r["status"] for c, r in lg["results"].items()} for lg in res["legs"]]


def assert_no_leak(res):
    for lg in res["legs"]:
        for r in lg["results"].values():
            if r["status"] == "ok":
                assert r["detour"]["leakM"] <= 2


def test_tylova(closures):
    res = compute(closures["tylova"], _router())
    (leg,) = res["legs"]
    assert leg["direction"] == "západ" and 135 <= leg["closedLen"] <= 145
    for r in leg["results"].values():
        assert r["status"] == "ok" and "Vančurova" in r["detour"]["via"] and "Tylova" not in r["detour"]["via"]
        assert -0.05 <= r["deltaKm"] <= 0.15
    assert_no_leak(res)


def test_1_maje(closures):
    res = compute(closures["maje"], _router())
    (leg,) = res["legs"]
    assert leg["direction"] == "severozápad"
    for r in leg["results"].values():
        assert r["status"] == "ok" and 0.2 <= r["deltaKm"] <= 0.5
        via = r["detour"]["via"]
        assert [n for n in via if n in ("Masarykova třída", "Husova", "Komenského")] == [
            "Masarykova třída",
            "Husova",
            "Komenského",
        ]
    assert_no_leak(res)


def test_dobnerova(closures):
    res = compute(closures["dobnerova"], _router())
    assert len(res["legs"]) == 2
    for lg in res["legs"]:
        st = {c: r["status"] for c, r in lg["results"].items()}
        assert st == {"car": "ok", "truck": "not-allowed", "mhd": "ok"}, st
    assert_no_leak(res)


def test_tylova_from_sumo_edges_does_not_leak():
    res = compute(edges.pieces(["1418919602#3", "1354186687", "23344208"]), _router())
    assert all(r["status"] == "ok" for r in res["legs"][0]["results"].values())
    assert_no_leak(res)


_r = None


def _router():
    global _r
    from planner_api.detours.valhalla import Valhalla

    _r = _r or Valhalla()
    return _r
