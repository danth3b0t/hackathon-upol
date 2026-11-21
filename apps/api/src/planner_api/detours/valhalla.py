"""Valhalla /route client behind one serialised gate shared by threads and processes (public server: ≤ 1 request/s)."""

import fcntl
import json
import logging
import os
import threading
import time
from pathlib import Path

import httpx

from . import config

log = logging.getLogger(__name__)

NO_ROUTE_CODES = {442, 171}  # 442 no path, 171 no suitable edge near a location (e.g. banned for the costing)
RETRY_STATUS = {429, 500, 502, 503, 504}

TRUCK = {"weight": 21.77, "height": 4.11, "width": 2.6, "length": 21.64, "axle_load": 9.07}
BUS = {"height": 3.2, "width": 2.55, "length": 12.0, "weight": 18.0}
COSTING = {"car": ("auto", {}), "truck": ("truck", {"truck": TRUCK}), "mhd": ("bus", {"bus": BUS})}


class NoRoute(Exception):
    def __init__(self, code: int, message: str):
        super().__init__(f"{code}: {message}")
        self.code = code


class RouterError(Exception):
    pass


class Gate:
    """At most one request in flight across threads (lock) and processes (flock on a shared file), and at least
    gap seconds between the end of one request and the start of the next. The last-request time lives in the lock file
    so a CLI cache filler and the API server pace each other."""

    def __init__(self, gap_s: float, lock_path: Path):
        self.gap_s = gap_s
        self.lock_path = lock_path
        self._lock = threading.Lock()
        self.calls = 0

    def run(self, fn):
        with self._lock:
            self.lock_path.parent.mkdir(parents=True, exist_ok=True)
            fd = os.open(self.lock_path, os.O_RDWR | os.O_CREAT, 0o644)
            try:
                fcntl.flock(fd, fcntl.LOCK_EX)
                raw = os.pread(fd, 64, 0)
                try:
                    last = float(raw.decode() or 0)
                except ValueError:
                    last = 0.0
                wait = last + self.gap_s - time.time()
                if wait > 0:
                    time.sleep(min(wait, self.gap_s))
                try:
                    return fn()
                finally:
                    self.calls += 1
                    os.ftruncate(fd, 0)
                    os.pwrite(fd, f"{time.time():.3f}".encode(), 0)
            finally:
                fcntl.flock(fd, fcntl.LOCK_UN)
                os.close(fd)


_gate: Gate | None = None
_gate_init = threading.Lock()


def gate() -> Gate:
    global _gate
    with _gate_init:
        if _gate is None:
            _gate = Gate(config.VALHALLA_GAP_S, config.LOCK_PATH)
        return _gate


class Valhalla:
    def __init__(self, url: str | None = None, gate_: Gate | None = None, client: httpx.Client | None = None,
                 retries: int = 3, backoff_s: float = 2.0):
        self.url = (url or config.VALHALLA_URL).rstrip("/") + "/route"
        self.gate = gate_ or gate()
        self.client = client or httpx.Client(timeout=config.VALHALLA_TIMEOUT_S,
                                             headers={"User-Agent": config.USER_AGENT})
        self.retries = retries
        self.backoff_s = backoff_s

    def route(self, locations: list[dict], category: str, exclude_polygons: list | None = None) -> dict:
        """Trip JSON for the category. Raises NoRoute (Valhalla says there is no route) or RouterError."""
        costing, options = COSTING[category]
        body: dict = {"locations": locations, "costing": costing, "directions_type": "maneuvers",
                      "units": "kilometers"}
        if options:
            body["costing_options"] = options
        if exclude_polygons:
            body["exclude_polygons"] = exclude_polygons
        for attempt in range(self.retries + 1):
            try:
                r = self.gate.run(lambda: self.client.post(self.url, json=body))
            except httpx.HTTPError as e:
                err = RouterError(f"síťová chyba: {type(e).__name__}")
                if attempt == self.retries:
                    raise err from e
                time.sleep(self.backoff_s * 2**attempt)
                continue
            if r.status_code in RETRY_STATUS:
                if attempt == self.retries:
                    raise RouterError(f"Valhalla HTTP {r.status_code}")
                retry_after = r.headers.get("retry-after", "")
                delay = float(retry_after) if retry_after.isdigit() else self.backoff_s * 2**attempt
                log.warning("valhalla %s, retrying in %.1f s", r.status_code, delay)
                time.sleep(min(delay, 60))
                continue
            try:
                data = r.json()
            except json.JSONDecodeError as e:
                raise RouterError(f"Valhalla HTTP {r.status_code}: neplatná odpověď") from e
            if r.status_code >= 400 or "trip" not in data:
                code = data.get("error_code") if isinstance(data, dict) else None
                msg = (data.get("error") if isinstance(data, dict) else None) or f"HTTP {r.status_code}"
                if code in NO_ROUTE_CODES:
                    raise NoRoute(code, msg)
                raise RouterError(f"Valhalla {code or r.status_code}: {msg}")
            return data["trip"]
        raise RouterError("nedosažitelné")
