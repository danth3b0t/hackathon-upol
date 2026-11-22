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
    road_class = row["road_class"]
    if road_class in ("D", "I"):
        return "stat"
    if road_class in ("II", "III"):
        return "kraj"
    if road_class == "private":
        return "ucelova"
    if road_class == "local" and row["road_owner"].startswith("Statutární město Olomouc"):
        return "mesto"
    return "nezjisteno"


def project(lon: float, lat: float) -> tuple[float, float]:
    return (lon * M_PER_DEG_LON, lat * M_PER_DEG_LAT)


class Network:
    def __init__(self, edges: dict[str, Edge], sha256: str):
        self.edges = edges
        self.sha256 = sha256

    @classmethod
    def load(cls, geojson_path: Path, owners_csv: Path) -> "Network":
        raw = geojson_path.read_bytes()
        with owners_csv.open(newline="", encoding="utf-8") as f:
            owners: dict[str, OwnerCategory] = {row["osm_way_id"]: owner_category(row) for row in csv.DictReader(f)}
        edges: dict[str, Edge] = {}
        for feature in json.loads(raw)["features"]:
            props = feature["properties"]
            if props.get("class") == "tram":
                continue
            coords = tuple((float(x), float(y)) for x, y in feature["geometry"]["coordinates"])
            length = LineString([project(*c) for c in coords]).length
            edges[props["id"]] = Edge(
                id=props["id"],
                name=props.get("name"),
                road_class=props.get("class") or "",
                coords=coords,
                length_m=round(length, 1),
                owner=owners.get(osm_way_id(props["id"]), "nezjisteno"),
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
