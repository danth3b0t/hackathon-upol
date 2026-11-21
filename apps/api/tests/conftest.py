from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from planner_api.main import create_app
from planner_api.network import Network
from planner_api.runner import FakeRunner
from planner_api.settings import Settings

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="session")
def network() -> Network:
    s = Settings()
    return Network.load(s.network_path, s.owners_csv)


@pytest.fixture
def runner() -> FakeRunner:
    return FakeRunner(step_s=0.01)


@pytest.fixture
def client(tmp_path, network, runner) -> Iterator[TestClient]:
    settings = Settings(env="test", db_path=tmp_path / "app.db", cache_dir=tmp_path / "cache", demo_login=True)
    with TestClient(create_app(settings, runner=runner, network=network)) as c:
        yield c


def login(client: TestClient, user_id: str) -> None:
    client.delete("/api/session")
    r = client.post("/api/session", json={"user_id": user_id})
    assert r.status_code == 200, r.text


def by_title(client: TestClient, fragment: str, **params) -> dict:
    items = client.get("/api/closures", params=params).json()["items"]
    return next(c for c in items if fragment in c["title"])
