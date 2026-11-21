"""Committed result cache: <CACHE_DIR>/<key>.json. Results containing an error are never written."""

import json
import os
import re
import tempfile
from pathlib import Path

from . import config
from .closure import PROFILE_VERSION
from .method import has_error

KEY = re.compile(r"[0-9a-f]{16}")


def path(key: str, root: Path | None = None) -> Path:
    if not KEY.fullmatch(key):
        raise ValueError("neplatný klíč")
    return (root or config.CACHE_DIR) / f"{key}.json"


def get(key: str, root: Path | None = None) -> dict | None:
    try:
        data = json.loads(path(key, root).read_text())
    except (FileNotFoundError, json.JSONDecodeError):
        return None
    if data.get("profileVersion") != PROFILE_VERSION:
        return None
    data["cached"] = True
    return data


def put(result: dict, root: Path | None = None) -> bool:
    if has_error(result):
        return False
    p = path(result["key"], root)
    p.parent.mkdir(parents=True, exist_ok=True)
    body = json.dumps(result | {"cached": False}, ensure_ascii=False, separators=(",", ":")) + "\n"
    fd, tmp = tempfile.mkstemp(dir=p.parent, suffix=".tmp")
    with os.fdopen(fd, "w") as f:
        f.write(body)
    os.replace(tmp, p)
    return True
