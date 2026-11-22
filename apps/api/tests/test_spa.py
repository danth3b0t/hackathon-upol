from fastapi.testclient import TestClient

from planner_api.main import create_app
from planner_api.settings import Settings


def test_spa_deep_links_fall_back_to_index(tmp_path, network):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>SPA</title>")
    (dist / "assets" / "app.js").write_text("console.log(1)")
    s = Settings(env="test", db_path=tmp_path / "a.db", cache_dir=tmp_path / "c", web_dist=dist)
    with TestClient(create_app(s, network=network)) as c:
        assert "SPA" in c.get("/").text
        assert "SPA" in c.get("/uzavirky/5?den=2027-05-03").text
        assert c.get("/assets/app.js").text == "console.log(1)"
        assert c.get("/api/health").json() == {"status": "ok"}
        missing = c.get("/api/no-such-route")
        assert missing.status_code == 404 and "SPA" not in missing.text
