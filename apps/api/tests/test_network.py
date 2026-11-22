import csv
import json

from planner_api.network import Network

COLS = ["segment_id", "osm_way_id", "road_class", "road_owner", "mid_lat", "mid_lon"]


def write_fixture(tmp_path, rows, features):
    owners = tmp_path / "owners.csv"
    with owners.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        for r in rows:
            w.writerow(dict(zip(COLS, r, strict=True)))
    geo = tmp_path / "network.geojson"
    geo.write_text(
        json.dumps(
            {
                "type": "FeatureCollection",
                "features": [
                    {"type": "Feature", "geometry": {"type": "LineString", "coordinates": c}, "properties": {"id": i}}
                    for i, c in features
                ],
            }
        )
    )
    return Network.load(geo, owners)


def test_owner_categories_and_split_ways(tmp_path):
    net = write_fixture(
        tmp_path,
        [
            # way 10 split at a municipal boundary: city part in the west, another municipality in the east
            ("osm-way-10-1", "10", "local", "Statutární město Olomouc", "49.60", "17.200"),
            ("osm-way-10-2", "10", "local", "Obec Bystrovany ⚠", "49.60", "17.300"),
            ("osm-way-20", "20", "I", "Czech Republic (ŘSD manages the property)", "49.60", "17.25"),
            ("osm-way-30", "30", "III", "Olomoucký kraj", "49.60", "17.25"),
            ("osm-way-40", "40", "local", "unknown – check cadastre", "49.60", "17.25"),
            ("osm-way-50", "50", "private", "private owner (check cadastre)", "49.60", "17.25"),
        ],
        [
            ("10#0", [[17.199, 49.60], [17.201, 49.60]]),
            ("-10#1", [[17.301, 49.60], [17.299, 49.60]]),
            ("20", [[17.25, 49.60], [17.251, 49.60]]),
            ("-30#2", [[17.25, 49.60], [17.251, 49.60]]),
            ("40", [[17.25, 49.60], [17.251, 49.60]]),
            ("50", [[17.25, 49.60], [17.251, 49.60]]),
            ("99", [[17.25, 49.60], [17.251, 49.60]]),
        ],
    )
    owners = {e.id: e.owner for e in net.edges.values()}
    assert owners == {
        "10#0": "mesto",
        "-10#1": "ucelova",
        "20": "stat",
        "-30#2": "kraj",
        "40": "nezjisteno",
        "50": "ucelova",
        "99": "nezjisteno",
    }


def test_demo_streets_have_owners(network):
    assert network.owners(["1036680350", "1036680351", "1036596968#0", "1036596968#1"]).keys() == {"stat"}
    assert network.owners(["243042027", "243042028", "10795084", "-1344839149"]).keys() == {"kraj"}
    assert network.owners(["1328221160", "-1328221160"]).keys() == {"mesto"}
