from datetime import date
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

API_ROOT = Path(__file__).resolve().parents[2]  # apps/api
REPO_ROOT = API_ROOT.parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="PLANNER_", env_file=".env", extra="ignore")

    env: str = "dev"
    db_path: Path = API_ROOT / "var" / "app.db"
    cache_dir: Path = API_ROOT / "var" / "cache"
    network_path: Path = REPO_ROOT / "apps" / "sim" / "public" / "data" / "network.geojson"
    owners_csv: Path = API_ROOT / "data" / "closure-authority-olomouc.csv"
    sim_dir: Path = REPO_ROOT / "apps" / "sim" / "pipeline"
    # "subprocess" runs the simulation CLI; "fake" returns a synthetic result (dev/tests until the CLI lands)
    sim_runner: str = "subprocess"
    impact_slots: int = 3
    web_dist: Path | None = REPO_ROOT / "apps" / "web" / "dist"  # served at / when it exists (production build)
    session_secret: str = "dev-only-secret-change-me"
    demo_login: bool = False
    demo_today: date | None = date(2027, 4, 12)
    conflict_distance_m: float = 500.0
    ref_prefix: str = "VZOR"
    seed_demo: bool = True


@lru_cache
def get_settings() -> Settings:
    return Settings()
