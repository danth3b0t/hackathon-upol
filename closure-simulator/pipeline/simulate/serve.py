"""Local API for the "Doprava" screen (PLAN.md): POST /api/scenario, GET /api/scenario/<id>.

One worker thread runs queued scenarios in order; results are cached on disk by scenario.key, so a repeated
request (any edge order) is answered from the cache. Restart the server after re-running the base.
"""
import json
import queue
import re
import threading
import traceback
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from . import scenario

MAX_BODY = 1 << 20
ID = re.compile(r"^/api/scenario/([0-9a-f]{16})$")


class Service:
    def __init__(self, base, cache=None, runner=None):
        if cache is None:
            cache = base["dir"].parent / "cache"
        self.namespace = scenario.namespace(base)
        self.base, self.cache = base, cache / self.namespace
        self.runner = runner if runner is not None else partial(scenario.run, cache=cache)
        self.jobs, self.lock, self.queue = {}, threading.Lock(), queue.Queue()
        threading.Thread(target=self.work, daemon=True).start()

    def submit(self, body):
        closed, window = scenario.validate(body, self.base)
        sid = scenario.key(closed, window, self.namespace)
        with self.lock:
            if (self.cache / f"{sid}.json").exists():
                return {"id": sid, "status": "done", "cached": True}
            job = self.jobs.get(sid)
            if job and job["status"] != "error":
                return {"id": sid, "status": job["status"], "cached": False}
            self.jobs[sid] = {"status": "queued", "progress": 0.0}
        self.queue.put((sid, closed, window))
        return {"id": sid, "status": "queued", "cached": False}

    def status(self, sid, *, encoded=False):
        with self.lock:
            job = dict(self.jobs.get(sid) or {})
        if job and job["status"] != "done":
            return {"id": sid, **job}
        if encoded:
            # Atomic store always writes a complete compact JSON object. Add dynamic
            # status fields to its envelope without decoding/re-encoding all edge rows.
            try:
                body = (self.cache / f"{sid}.json").read_bytes()
            except FileNotFoundError:
                return None
            prefix = b'{"status":"done","progress":1.0,"cached":' + (b'false,' if job else b'true,')
            return prefix + body[1:]
        result = scenario.cached(sid, self.cache)
        if result is None:
            return None
        return {"id": sid, "status": "done", "progress": 1.0, "cached": not job, **result}

    def work(self):
        while True:
            sid, closed, window = self.queue.get()

            def progress(x):
                with self.lock:
                    self.jobs[sid]["progress"] = round(x, 3)

            with self.lock:
                self.jobs[sid]["status"] = "running"
            try:
                scenario.store(self.runner(self.base, closed, window, progress), self.cache)
                state = {"status": "done", "progress": 1.0}
            except Exception as e:  # the job reports the failure; the worker keeps serving
                traceback.print_exc()
                state = {"status": "error", "error": f"Výpočet selhal: {e}"}
            with self.lock:
                self.jobs[sid].update(state)


def handler(service):
    class Handler(BaseHTTPRequestHandler):
        def reply(self, code, payload):
            data = payload if isinstance(payload, bytes) else json.dumps(
                payload, ensure_ascii=False, separators=(",", ":")).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_POST(self):
            if self.path != "/api/scenario":
                return self.reply(404, {"error": "Neznámá adresa."})
            length = int(self.headers.get("Content-Length") or 0)
            if length > MAX_BODY:
                return self.reply(413, {"error": "Požadavek je příliš velký."})
            try:
                body = json.loads(self.rfile.read(length) or b"null")
            except ValueError:
                return self.reply(400, {"error": "Požadavek není platný JSON."})
            try:
                out = service.submit(body)
            except scenario.Invalid as e:
                return self.reply(400, {"error": str(e)})
            self.reply(200 if out["cached"] else 202, out)

        def do_GET(self):
            m = ID.match(self.path)
            if not m:
                return self.reply(404, {"error": "Neznámá adresa."})
            out = service.status(m[1], encoded=True)
            if out is None:
                return self.reply(404, {"error": "Scénář nenalezen."})
            self.reply(200, out)

        def log_message(self, fmt, *args):
            pass

    return Handler


def server(service, host="127.0.0.1", port=8765):
    return ThreadingHTTPServer((host, port), handler(service))
