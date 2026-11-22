import gzip

from fastapi.testclient import TestClient

from planner_api.main import create_app
from planner_api.settings import Settings


def test_spa_deep_links_fall_back_to_index(tmp_path, network):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>SPA</title>")
    (dist / "assets" / "app.js").write_text("console.log(1)")
    (dist / "data").mkdir()
    (dist / "data" / "network.geojson").write_text('{"type": "FeatureCollection", "features": []}')
    s = Settings(env="test", db_path=tmp_path / "a.db", cache_dir=tmp_path / "c", web_dist=dist)
    with TestClient(create_app(s, network=network)) as c:
        assert "SPA" in c.get("/").text
        assert "SPA" in c.get("/uzavirky/5?den=2027-05-03").text
        asset = c.get("/assets/app.js")
        assert asset.text == "console.log(1)" and asset.headers["cache-control"].endswith("immutable")
        assert c.get("/").headers["cache-control"] == "no-cache"
        assert c.get("/data/network.geojson").headers["content-type"] == "application/geo+json"
        assert c.get("/api/health").json() == {"status": "ok"}
        for path in ("/tiles/olomouc.pmtiles", "/data/missing.json", "/assets/old-1234.js", "/favicon.ico"):
            r = c.get(path)
            assert r.status_code == 404 and "SPA" not in r.text, path
        missing = c.get("/api/no-such-route")
        assert missing.status_code == 404 and missing.json()["code"] == "not_found"


def test_precompressed_copies_are_served_when_accepted(tmp_path, network):
    dist = tmp_path / "dist"
    (dist / "data").mkdir(parents=True)
    (dist / "tiles").mkdir()
    (dist / "index.html").write_text("<!doctype html><title>SPA</title>")
    body = '{"type": "FeatureCollection", "features": []}'
    (dist / "data" / "network.geojson").write_text(body)
    (dist / "data" / "network.geojson.gz").write_bytes(gzip.compress(b'{"from": "gz"}'))
    (dist / "data" / "network.geojson.br").write_bytes(b"BROTLI-BYTES")
    (dist / "data" / "plain.json").write_text('{"plain": true}')
    (dist / "tiles" / "olomouc.pmtiles").write_bytes(b"PMTiles" + b"\0" * 2000)
    (dist / "tiles" / "olomouc.pmtiles.gz").write_bytes(b"must never be served")
    s = Settings(env="test", db_path=tmp_path / "a.db", cache_dir=tmp_path / "c", web_dist=dist)
    with TestClient(create_app(s, network=network)) as c:
        with c.stream("GET", "/data/network.geojson", headers={"accept-encoding": "gzip, deflate, br"}) as r:
            raw = b"".join(r.iter_raw())
            assert r.headers["content-encoding"] == "br" and raw == b"BROTLI-BYTES"
            assert r.headers["content-type"] == "application/geo+json" and r.headers["vary"] == "Accept-Encoding"
        r = c.get("/data/network.geojson", headers={"accept-encoding": "gzip"})
        assert r.headers["content-encoding"] == "gzip" and r.json() == {"from": "gz"}  # not compressed twice
        r = c.get("/data/network.geojson", headers={"accept-encoding": "br;q=0, gzip"})
        assert r.headers["content-encoding"] == "gzip"
        r = c.get("/data/network.geojson", headers={"accept-encoding": "identity"})
        assert "content-encoding" not in r.headers and r.text == body
        r = c.get("/data/plain.json", headers={"accept-encoding": "br"})
        assert "content-encoding" not in r.headers and r.json() == {"plain": True}
        r = c.get("/tiles/olomouc.pmtiles", headers={"accept-encoding": "gzip", "range": "bytes=0-6"})
        assert r.status_code == 206 and r.content == b"PMTiles"
