"""Detour settings from the environment (names match the api settings: VALHALLA_URL, VALHALLA_GAP_S)."""

import os
from pathlib import Path

API_ROOT = Path(__file__).resolve().parents[3]  # apps/api


def _env(name: str, default: str) -> str:
    """PLANNER_<NAME> (the API's settings prefix) or <NAME>."""
    return os.environ.get(f"PLANNER_{name}") or os.environ.get(name) or default


VALHALLA_URL = _env("VALHALLA_URL", "https://valhalla1.openstreetmap.de")
# never below the public server's 1 request/s; a self-hosted server can set 0 explicitly via VALHALLA_GAP_S=0
VALHALLA_GAP_S = max(float(_env("VALHALLA_GAP_S", "1.1")), 0.0)
# public server: at most 100 polygon vertices per request (service_limits); 5 per closed square
EXCLUDE_MAX_SQUARES = int(_env("VALHALLA_EXCLUDE_MAX_SQUARES", "20"))
VALHALLA_TIMEOUT_S = float(os.environ.get("VALHALLA_TIMEOUT_S", "30"))
USER_AGENT = "olomouc-detour-hackathon/0.1"
CACHE_DIR = Path(os.environ.get("DETOUR_CACHE_DIR", API_ROOT / "detour-cache"))
# shared by every process that talks to Valhalla (API server, CLI cache filler)
LOCK_PATH = Path(os.environ.get("VALHALLA_LOCK", Path(os.environ.get("TMPDIR", "/tmp")) / "planner-valhalla.lock"))
ATTRIBUTION = "© OpenStreetMap contributors · routing: Valhalla (FOSSGIS)"
