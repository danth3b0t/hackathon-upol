import hashlib

import pytest

from planner_api.detours.closure import InvalidClosure, Piece, key, parse, stretches
from planner_api.detours.method import exclusion_squares


def seg(coords, **kw):
    return {"coords": coords, **kw}


def test_key_matches_spec_algorithm_by_hand():
    pieces = parse({"closure": {"segments": [seg([[17.2, 49.5], [17.1, 49.4]])]}})
    # reversed order is lexicographically smaller
    raw = "v2|17.100000,49.400000;17.200000,49.500000"
    assert key(pieces) == hashlib.sha256(raw.encode()).hexdigest()[:16]


def test_key_ignores_direction_order_and_directed_copies(closures):
    ty = closures["tylova"]
    reversed_ = [Piece(p.coords[::-1], p.name, p.oneway) for p in reversed(ty)]
    both = ty + reversed_
    assert key(ty) == key(reversed_) == key(both)
    assert key(ty) != key(ty[:2])


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"closure": {"segments": []}},
        {"closure": {"segments": [seg([[17.2, 49.5]])]}},
        {"closure": {"segments": [seg([[17.2, "49.5"], [17.1, 49.4]])]}},
        {"closure": {"segments": [seg([[17.2, 49.5], [17.2, 49.5]])]}},
        {"closure": {"segments": [seg([[17.2, 49.5], [float("nan"), 49.4]])]}},
        {"closure": {"segments": [seg([[17.2, 95], [17.1, 49.4]])]}},
        {"closure": {"segments": [seg([[17.2, 49.5], [17.1, 49.4]], oneway="yes")]}},
        [1, 2],
    ],
)
def test_rejects_malformed(body):
    with pytest.raises(InvalidClosure):
        parse(body)


def test_tylova_chains_into_one_oneway_stretch(closures):
    (st,) = stretches(closures["tylova"])
    assert st.oneway and st.line[0] == (17.247833, 49.593501) and st.line[-1] == (17.246028, 49.593102)


def test_directed_copies_become_one_two_way_stretch(closures):
    ty = closures["tylova"]
    both = ty + [Piece(p.coords[::-1], p.name, True) for p in ty]
    (st,) = stretches(both)
    (fwd,) = stretches(ty)
    assert not st.oneway and st.line in (fwd.line, fwd.line[::-1])


def test_mixed_and_disjoint_pieces():
    a = Piece(((0.0, 0.0), (0.001, 0.0)), oneway=True)
    b = Piece(((0.001, 0.0), (0.002, 0.0)), oneway=False)
    far = Piece(((1.0, 1.0), (1.001, 1.0)))
    sts = stretches([a, b, far])
    assert len(sts) == 2 and not sts[0].oneway and len(sts[0].line) == 3


def test_exclusion_squares_count_and_size(closures):
    # one square per ~50 m, plus one in every vertex-to-vertex segment that has none
    # Dobnerova 58 m: vertices at 0, 11, 58 m; spec square at 29 m → +1 in the 0–11 m segment
    dob = exclusion_squares(closures["dobnerova"])
    assert len(dob) == 2
    sq = exclusion_squares(closures["maje"])  # 136 m, 12 segments, spec squares at 34 and 102 m
    assert len(sq) == 12
    ring = max(sq, key=lambda r: r[1][0] - r[0][0])
    width_m = (ring[1][0] - ring[0][0]) * 111_320 * 0.6485
    assert 3.9 < width_m < 4.1
    tiny = exclusion_squares([Piece(((17.0, 49.0), (17.0, 49.00004)))])  # 4.4 m → half-side 1.1 m
    assert abs((tiny[0][2][1] - tiny[0][0][1]) * 110_574 - 2.2) < 0.05
