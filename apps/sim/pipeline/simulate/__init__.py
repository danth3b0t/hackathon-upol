"""M5 · workstream H: citywide weekday base (SUMO meso-LTM + duaIterate/Gawron) and the closure runner behind the local API."""
import os
import sys
from pathlib import Path

import sumo

PIPELINE = Path(__file__).resolve().parent.parent
ROOT = PIPELINE.parent
NET = ROOT / "data" / "work" / "net" / "build" / "net.net.xml"
GEOJSON = ROOT / "public" / "data" / "network.geojson"
DEMAND = ROOT / "data" / "work" / "demand"
WORK = ROOT / "data" / "work" / "sim"
OUT = ROOT / "public" / "data" / "traffic"
BIN = Path(sumo.SUMO_HOME) / "bin"
TOOLS = Path(sumo.SUMO_HOME) / "tools"

# randomTrips.py and duaIterate.py find duarouter/sumo through SUMO_HOME
os.environ.setdefault("SUMO_HOME", sumo.SUMO_HOME)
sys.path.append(str(TOOLS))

SEED = 42
TELEPORT_S = 300
# One engine configuration for the DUA iterations, the closure runs and their paired base runs.
MESO = ["--mesosim", "--meso-ltm", "true", "--meso-junction-control", "--seed", str(SEED),
        "--time-to-teleport", str(TELEPORT_S)]
