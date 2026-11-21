import json
import os
from pathlib import Path

import pytest

from planner_api.detours.closure import parse

FIX = json.loads((Path(__file__).parent / "acceptance.json").read_text())


def pytest_configure(config):
    config.addinivalue_line("markers", "live: calls the public Valhalla server (set DETOUR_LIVE=1)")


def pytest_collection_modifyitems(config, items):
    if os.environ.get("DETOUR_LIVE") == "1":
        return
    skip = pytest.mark.skip(reason="live Valhalla test; set DETOUR_LIVE=1")
    for item in items:
        if "live" in item.keywords:
            item.add_marker(skip)


@pytest.fixture
def closures():
    return {k: parse({"closure": {"segments": v}}) for k, v in FIX.items()}
