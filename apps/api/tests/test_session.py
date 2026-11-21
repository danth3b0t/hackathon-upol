import pytest
from fastapi.testclient import TestClient

from planner_api.main import create_app
from planner_api.settings import Settings


def test_demo_users_and_me(client):
    ids = {u["id"] for u in client.get("/api/demo-users").json()}
    assert ids == {"jana-dvorakova", "petr-novak", "lucie-horakova", "tomas-kriz"}
    assert client.get("/api/session").json()["user"] is None
    assert client.post("/api/session", json={"user_id": "martin-cerny"}).status_code == 422
    client.post("/api/session", json={"user_id": "jana-dvorakova"})
    me = client.get("/api/session").json()
    assert me["user"]["org"]["name"] == "Stavby Haná s.r.o." and me["user"]["initials"] == "JD"
    assert me["today"] == "2027-04-12"
    assert client.delete("/api/session").status_code == 204
    assert client.get("/api/session").json()["user"] is None


def test_demo_login_disabled(tmp_path, network):
    s = Settings(env="test", db_path=tmp_path / "a.db", cache_dir=tmp_path / "c", demo_login=False)
    with TestClient(create_app(s, network=network)) as c:
        assert c.get("/api/demo-users").status_code == 404
        assert c.post("/api/session", json={"user_id": "jana-dvorakova"}).status_code == 404


def test_demo_login_refused_in_prod():
    with pytest.raises(RuntimeError):
        create_app(Settings(env="prod", demo_login=True))
