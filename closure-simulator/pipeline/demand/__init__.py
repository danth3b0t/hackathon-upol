"""Workstream F: 24-hour average-weekday car-driver demand prior for Olomouc (zones, SUMO TAZ, SUMO trips).

See __main__.py for usage.
"""
from pathlib import Path

from network import ROOT  # noqa: F401 - importing network also puts SUMO's tools (sumolib) on sys.path

PIPELINE = Path(__file__).resolve().parent.parent
INPUTS = PIPELINE / "inputs" / "demand"
RAW = ROOT / "data" / "raw" / "demand"
WORK = ROOT / "data" / "work" / "demand"
NET_DIR = ROOT / "data" / "work" / "net" / "build"
NETWORK_LOCK = PIPELINE / "inputs" / "network.lock.json"
ARCHIVE = ROOT / "data" / "work" / "archive"
ARCHIVE_MANIFEST = PIPELINE / "inputs" / "archive-manifest.json"
SENSORS = ROOT / "public" / "data" / "sensors.json"
EVENTS = ROOT / "public" / "data" / "events.json"
SEED = 42
