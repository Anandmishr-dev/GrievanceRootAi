import os
from functools import lru_cache
from pathlib import Path

try:
    from dotenv import load_dotenv
except ImportError:  # pragma: no cover
    def load_dotenv(*_args, **_kwargs):
        return False

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")


def _normalize_database_url(raw_url: str) -> str:
    if raw_url.startswith("postgres://"):
        return raw_url.replace("postgres://", "postgresql://", 1)
    return raw_url


class Settings:
    def __init__(self) -> None:
        default_db_path = (BASE_DIR / "data" / "grievanceroot.db").as_posix()
        raw_db = os.getenv("DATABASE_URL", f"sqlite:///{default_db_path}")
        self.database_url: str = _normalize_database_url(raw_db)

        raw_origins = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
        )
        self.cors_origins: list[str] = [
            origin.strip() for origin in raw_origins.split(",") if origin.strip()
        ]
        self.seed_demo_data: bool = os.getenv("SEED_DEMO_DATA", "true").lower() == "true"
        self.enable_live_evidence: bool = (
            os.getenv("ENABLE_LIVE_EVIDENCE", "false").lower() == "true"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
