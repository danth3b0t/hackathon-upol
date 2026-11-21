"""Deterministic OpenAPI export: `python -m planner_api.openapi [out.json]`."""

import json
import sys
from pathlib import Path

from .main import create_app
from .settings import Settings


def normalise(node):
    """orval rejects OpenAPI 3.2 `itemSchema` on SSE responses; keep it as `x-itemSchema`."""
    if isinstance(node, dict):
        return {("x-itemSchema" if k == "itemSchema" else k): normalise(v) for k, v in node.items()}
    if isinstance(node, list):
        return [normalise(v) for v in node]
    return node


def export() -> str:
    schema = normalise(create_app(Settings(demo_login=True, env="dev")).openapi())
    return json.dumps(schema, indent=2, sort_keys=True, ensure_ascii=False) + "\n"


if __name__ == "__main__":
    text = export()
    if len(sys.argv) > 1:
        Path(sys.argv[1]).write_text(text, encoding="utf-8")
    else:
        sys.stdout.write(text)
