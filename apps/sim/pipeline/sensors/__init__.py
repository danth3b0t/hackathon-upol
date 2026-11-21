"""Milestone 3 · workstream C: archived sensors and signal controllers matched to the SUMO network."""
from pathlib import Path

PIPELINE = Path(__file__).resolve().parent.parent
ROOT = PIPELINE.parent
ARCHIVE = ROOT / "data" / "work" / "archive"
RAW = ROOT / "data" / "raw" / "archive"
NET = ROOT / "data" / "work" / "net" / "build"
WORK = ROOT / "data" / "work" / "sensors"
OUT = ROOT / "public" / "data" / "sensors.json"
