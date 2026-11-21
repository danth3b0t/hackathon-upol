"""Detour settings from the environment (names match the api settings: VALHALLA_URL, VALHALLA_GAP_S)."""

import os
from pathlib import Path

API_ROOT = Path(__file__).resolve().parents[3]  # apps/api

VALHALLA_URL = os.environ.get("VALHALLA_URL", "https://valhalla1.openstreetmap.de")
VALHALLA_GAP_S = max(float(os.environ.get("VALHALLA_GAP_S", "1.1")), 0.0)
VALHALLA_TIMEOUT_S = float(os.environ.get("VALHALLA_TIMEOUT_S", "30"))
USER_AGENT = "olomouc-detour-hackathon/0.1"
CACHE_DIR = Path(os.environ.get("DETOUR_CACHE_DIR", API_ROOT / "detour-cache"))
# shared by every process that talks to Valhalla (API server, CLI cache filler)
LOCK_PATH = Path(os.environ.get("VALHALLA_LOCK", Path(os.environ.get("TMPDIR", "/tmp")) / "planner-valhalla.lock"))
ATTRIBUTION = "© OpenStreetMap contributors · routing: Valhalla (FOSSGIS)"
