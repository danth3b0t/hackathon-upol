"""SUMO network edges with their road owner (OSM way → closure-authority CSV)."""

import csv
import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

from shapely import LineString, MultiLineString

from .schemas import OwnerCategory

# Local equirectangular metres around Olomouc (same constants as the prototype).
M_PER_DEG_LON = 72_200.0
M_PER_DEG_LAT = 111_200.0

OWNER_CATEGORIES = ("stat", "kraj", "mesto", "ucelova", "nezjisteno")
OWNER_LABELS: dict[OwnerCategory, str] = {
    "stat": "Stát · ŘSD",
    "kraj": "Kraj · SSOK",
    "mesto": "Město Olomouc",
    "ucelova": "Účelová komunikace · jiný vlastník",
    "nezjisteno": "Vlastník nezjištěn",
}


@dataclass(frozen=True)
class Edge:
    id: str
    name: str | None
    road_class: str
    coords: tuple[tuple[float, float], ...]
    length_m: float
    owner: OwnerCategory


def osm_way_id(edge_id: str) -> str:
    return edge_id.lstrip("-").split("#")[0]


def owner_category(row: dict[str, str]) -> OwnerCategory:
    road_class, owner = row["road_class"], row["road_owner"]
    if road_class in ("D", "I"):
        return "stat"
    if road_class in ("II", "III"):
        return "kraj"
    if road_class == "private":
        return "ucelova"
    if road_class == "local" and owner.startswith("Statutární město Olomouc"):
        return "mesto"
    if road_class == "local" and owner.startswith(("Obec ", "Město ", "Městys ")):
        return "ucelova"  # local road of another municipality → "jiný vlastník"
    return "nezjisteno"


@dataclass(frozen=True)
class OwnerRow:
    category: OwnerCategory
    mid: tuple[float, float]  # projected metres


def load_owner_rows(owners_csv: Path) -> dict[str, list[OwnerRow]]:
    """OSM way id → rows; a way split at municipal boundaries has several rows."""
    out: dict[str, list[OwnerRow]] = {}
    with owners_csv.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            mid = project(float(row["mid_lon"]), float(row["mid_lat"]))
            out.setdefault(row["osm_way_id"], []).append(OwnerRow(owner_category(row), mid))
    return out


def edge_owner(rows: list[OwnerRow] | None, line: LineString) -> OwnerCategory:
    """Owner of one SUMO edge: the only row, or for a split way the row whose midpoint is nearest the edge midpoint."""
    if not rows:
        return "nezjisteno"
    if len(rows) == 1:
        return rows[0].category
    p = line.interpolate(0.5, normalized=True)
    return min(rows, key=lambda r: (r.mid[0] - p.x) ** 2 + (r.mid[1] - p.y) ** 2).category


def project(lon: float, lat: float) -> tuple[float, float]:
    return (lon * M_PER_DEG_LON, lat * M_PER_DEG_LAT)


class Network:
    def __init__(self, edges: dict[str, Edge], sha256: str):
        self.edges = edges
        self.sha256 = sha256

    @classmethod
    def load(cls, geojson_path: Path, owners_csv: Path) -> "Network":
        raw = geojson_path.read_bytes()
        owners = load_owner_rows(owners_csv)
        edges: dict[str, Edge] = {}
        for feature in json.loads(raw)["features"]:
            props = feature["properties"]
            if props.get("class") == "tram":
                continue
            coords = tuple((float(x), float(y)) for x, y in feature["geometry"]["coordinates"])
            line = LineString([project(*c) for c in coords])
            edges[props["id"]] = Edge(
                id=props["id"],
                name=props.get("name"),
                road_class=props.get("class") or "",
                coords=coords,
                length_m=round(line.length, 1),
                owner=edge_owner(owners.get(osm_way_id(props["id"])), line),
            )
        return cls(edges, hashlib.sha256(raw).hexdigest())

    def unknown(self, edge_ids: list[str]) -> list[str]:
        return [e for e in edge_ids if e not in self.edges]

    def length(self, edge_ids: list[str]) -> float:
        return round(sum(self.edges[e].length_m for e in edge_ids if e in self.edges), 1)

    def owners(self, edge_ids: list[str]) -> dict[OwnerCategory, float]:
        out: dict[OwnerCategory, float] = {}
        for e in edge_ids:
            edge = self.edges.get(e)
            if edge:
                out[edge.owner] = round(out.get(edge.owner, 0.0) + edge.length_m, 1)
        return out

    def geometry(self, edge_ids: list[str]) -> MultiLineString:
        return MultiLineString([[project(*c) for c in self.edges[e].coords] for e in edge_ids if e in self.edges])

    def distance_m(self, a: list[str], b: list[str]) -> float | None:
        ga, gb = self.geometry(a), self.geometry(b)
        if ga.is_empty or gb.is_empty:
            return None
        return round(float(ga.distance(gb)), 1)
