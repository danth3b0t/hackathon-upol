"""Milestone 3: citywide SUMO road network of Olomouc from a pinned OpenStreetMap extract, with a scripted audit."""
import gzip
import os
import sys
from pathlib import Path

import sumo

PIPELINE = Path(__file__).resolve().parent.parent
ROOT = PIPELINE.parent
INPUTS = PIPELINE / "inputs"
WORK = ROOT / "data" / "work" / "net"
TOOLS = Path(sumo.SUMO_HOME) / "tools"

# randomTrips.py finds duarouter and netconvert validates its inputs only through SUMO_HOME
os.environ.setdefault("SUMO_HOME", sumo.SUMO_HOME)
sys.path.append(str(TOOLS))


def open_osm(path):
    return gzip.open(path) if path.suffix == ".gz" else open(path, "rb")
