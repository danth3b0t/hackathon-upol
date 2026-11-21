"""Milestone 3 network build and audit on a tiny hand-made OSM fixture. Offline; netconvert and netcheck.py run.

The fixture: a 3x3 two-way grid, a two-node cluster 8 m apart with six arms that netconvert refuses to join, and a
separate eight-way component (ways 901-908) that no grid edge connects to.
"""
import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path

import pytest

from network import audit, build, export, fetch
import sumolib  # on sys.path once network is imported

FIX = Path(__file__).resolve().parent / "fixtures" / "network"
OSM = FIX / "tiny.osm.xml"
BOUNDARY = FIX / "boundary.json"
NODES = {n.get("id"): (float(n.get("lon")), float(n.get("lat"))) for n in ET.parse(OSM).getroot().iter("node")}
SEPARATE = {f"{sign}{way}" for way in range(901, 909) for sign in ("", "-")}
# A loop with a signalised pedestrian crossing (node 2, 100 m east of node 1) and a one-way spur (way 20) that a
# no_straight_on restriction keeps from continuing onto the one-way way 21.
CROSSING = FIX / "crossing.osm.xml"
CROSSING_NODES = {n.get("id"): (float(n.get("lon")), float(n.get("lat")))
                  for n in ET.parse(CROSSING).getroot().iter("node")}


def offset(node, dx, dy):
    lon, lat = CROSSING_NODES[node]
    return {"lon": lon + dx / (111_320 * math.cos(math.radians(lat))), "lat": lat + dy / 111_320}


CONTROLLERS = [{"id": "c1", "name": "přechod", "status": "Active", **offset("2", 0, 10)},
               {"id": "c2", "name": "bez signálů", "status": "Active", **offset("2", 0, 300)}]


@pytest.fixture(scope="module")
def work(tmp_path_factory):
    d = tmp_path_factory.mktemp("net")
    (d / "no-patches").mkdir()
    build.build(OSM, d / "a", patch_dir=d / "no-patches")
    return d


@pytest.fixture(scope="module")
def result(work):
    return audit.audit(work / "a", OSM, BOUNDARY)


def edge_ids(net):
    return {e.get("id") for e in ET.parse(net).getroot().iter("edge") if e.get("function") != "internal"}


def test_build_is_deterministic_apart_from_the_header(work):
    again, _, _ = build.build(OSM, work / "b", patch_dir=work / "no-patches")
    first = work / "a" / "net.net.xml"
    assert first.read_bytes() != again.read_bytes()  # the header carries the generation time
    assert build.digest(first) == build.digest(again)
    changed = work / "changed.net.xml"
    changed.write_bytes(first.read_bytes().replace(b'speed="13.89"', b'speed="13.88"', 1))
    assert build.digest(changed) != build.digest(first)


def test_audit_flags_the_separate_component_and_the_unjoined_cluster(work, result):
    by_type = {}
    for p in result["problems"]:
        by_type.setdefault(p["type"], []).append(p)
    [component] = by_type["outside_main_component"]
    assert set(component["edges"]) == SEPARATE
    assert component["message"].startswith("Chybí vjezd i výjezd pro auta") and result["outsideBugs"] == 0
    [cluster] = by_type["unjoined_cluster"]
    assert cluster["message"].startswith("Not joining junctions 41,42 ")
    (x1, y1), (x2, y2) = NODES["41"], NODES["42"]
    assert cluster["lon"] == pytest.approx((x1 + x2) / 2, abs=2e-6)
    assert cluster["lat"] == pytest.approx((y1 + y2) / 2, abs=2e-6)
    assert {"108", "-108"} <= set(cluster["edges"])
    total = len(edge_ids(work / "a" / "net.net.xml"))  # the boundary encloses the whole fixture
    assert result["component"]["share"] == pytest.approx((total - len(SEPARATE)) / total)
    assert result["component"]["share"] < audit.SHARE_TARGET


def test_geojson_is_lon_lat_within_the_fixture_bbox(work, result):
    out = work / "network.geojson"
    export.geojson(work / "a", result["main"], result["passenger"], result["problems"], out)
    features = json.loads(out.read_text())["features"]
    lons, lats = zip(*NODES.values())
    for f in features:
        for lon, lat in f["geometry"]["coordinates"]:
            assert min(lons) - 1e-6 <= lon <= max(lons) + 1e-6 and min(lats) - 1e-6 <= lat <= max(lats) + 1e-6
            assert round(lon, 6) == lon and round(lat, 6) == lat
    assert {f["properties"]["id"] for f in features} == edge_ids(work / "a" / "net.net.xml")
    assert {f["properties"]["id"] for f in features if not f["properties"]["in_main_component"]} == SEPARATE


def test_osm_patch_replaces_way_tags_and_is_refused_without_reason_or_with_other_nodes(tmp_path):
    patches = tmp_path / "patches"
    patches.mkdir()
    patch = patches / "01-oneway.osm.xml"
    node = '<node id="{0}" lat="{2}" lon="{1}"/>'

    def write(nds):
        patch.write_text('<osm version="0.6">' + "".join(node.format(n, *NODES[n]) for n in nds)
                         + '<way id="901">' + "".join(f'<nd ref="{n}"/>' for n in nds)
                         + '<tag k="highway" v="residential"/><tag k="oneway" v="yes"/></way></osm>')

    write(["51", "52"])
    with pytest.raises(RuntimeError, match="one-line reason"):
        build.build(OSM, tmp_path / "net", patch_dir=patches)
    (patches / "01-oneway.reason.txt").write_text("test: way 901 becomes one-way\n")
    net, reasons, _ = build.build(OSM, tmp_path / "net", patch_dir=patches)
    assert reasons == {"01-oneway": "test: way 901 becomes one-way"}
    assert "901" in edge_ids(net) and "-901" not in edge_ids(net)
    write(["51", "53"])
    with pytest.raises(RuntimeError, match="same nodes"):
        build.build(OSM, tmp_path / "net2", patch_dir=patches)


def test_offline_refuses_unpinned_or_changed_inputs(tmp_path):
    osm_dir, lock = tmp_path / "osm", tmp_path / "lock.json"
    osm_dir.mkdir()
    with pytest.raises(RuntimeError, match="not pinned"):
        fetch.pinned(True, osm_dir, lock)
    (osm_dir / fetch.BOUNDARY).write_bytes(BOUNDARY.read_bytes())
    lock.write_text(json.dumps({"files": {fetch.BOUNDARY: {"sha256": "0" * 64, "query": fetch.BOUNDARY_QUERY}}}))
    with pytest.raises(RuntimeError, match="does not match its pinned sha256"):
        fetch.pinned(True, osm_dir, lock)


@pytest.fixture(scope="module")
def crossing(tmp_path_factory):
    d = tmp_path_factory.mktemp("crossing")
    (d / "no-patches").mkdir()
    return d


def tls_near(d, point, radius=30):
    return [p for p in build.tls_points(d) if build.metres((point["lon"], point["lat"]), p) <= radius]


def test_controller_with_osm_signals_gets_a_tls_and_one_without_is_not_counted(crossing):
    build.build(CROSSING, crossing / "plain", patch_dir=crossing / "no-patches")
    assert not tls_near(crossing / "plain", CONTROLLERS[0])  # --tls.discard-simple drops the crossing signal
    _, _, forced = build.build(CROSSING, crossing / "net", patch_dir=crossing / "no-patches",
                               controllers=CONTROLLERS)
    assert forced == ["2"]
    assert tls_near(crossing / "net", CONTROLLERS[0]) and not tls_near(crossing / "net", CONTROLLERS[1])
    result = audit.audit(crossing / "net", CROSSING, BOUNDARY, CONTROLLERS)
    assert [(c["id"], c["osmSignals"], c["tls"]) for c in result["controllers"]] == [
        ("c1", ["2"], True), ("c2", [], False)]


def test_audit_marks_a_group_stranded_by_a_missing_connection_as_a_possible_import_bug(crossing):
    build.build(CROSSING, crossing / "bug", patch_dir=crossing / "no-patches")
    result = audit.audit(crossing / "bug", CROSSING, BOUNDARY)
    [group] = [p for p in result["problems"] if p["type"] == "outside_main_component"]
    assert set(group["edges"]) == {"20", "21"}
    assert group["message"].startswith("Možná chyba importu – chybí spojení na navazující úseky (20, 21)")
    assert result["outsideBugs"] == 1


def test_access_tags_bar_cars_per_class_without_merging_and_destination_ways_are_listed(tmp_path):
    (tmp_path / "no-patches").mkdir()
    osm = FIX / "access.osm.xml"
    net_file, _, _ = build.build(osm, tmp_path / "net", patch_dir=tmp_path / "no-patches")
    net = sumolib.net.readNet(str(net_file))
    by_way = {}
    for e in net.getEdges():
        ways = audit.origins(e)
        assert not ({"40", "42"} & set(ways) and "41" in ways)  # the restricted way is not merged into its row
        for w in ways:
            by_way.setdefault(w, []).append(e)
    allowed = {w: {c for c in ("passenger", "bus", "truck") if all(e.allows(c) for e in es)}
               for w, es in by_way.items()}
    assert allowed["41"] == {"bus"}  # motor_vehicle=no, psv=yes
    assert allowed["49"] == {"bus", "truck"}  # motorcar=no
    assert allowed["40"] == allowed["42"] == allowed["44"] == allowed["45"] == {"passenger", "bus", "truck"}
    result = audit.audit(tmp_path / "net", osm, BOUNDARY)
    assert result["access"] == {"barredWays": 2, "inNetwork": 2, "applied": 2, "serviceOnlyWays": 1}
    [service] = [p for p in result["problems"] if p["type"] == "service_only"]
    assert set(service["edges"]) == {e.getID() for e in by_way["45"]}
