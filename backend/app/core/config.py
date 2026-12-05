from functools import lru_cache
from pathlib import Path
from typing import List, Optional

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Environment-driven application configuration."""

    app_name: str = "PMS"
    environment: str = "development"
    log_level: str = "INFO"

    jwt_secret_key: str = "dev-secret-change-before-production-32bytes"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    database_url: str = f"sqlite:///{(BASE_DIR / 'docket.db').as_posix()}"
    cors_origins: str = "http://localhost:5173,http://localhost:3000,http://localhost:8080"
    cors_origin_regex: Optional[str] = None
    pbac_policy_path: str = str(BASE_DIR / "config" / "policies.yaml")
    seed_demo_data: bool = False
    static_dir: Optional[str] = None

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        if isinstance(value, str):
            if value.startswith("postgres://"):
                return "postgresql+psycopg://" + value[len("postgres://") :]
            if value.startswith("postgresql://"):
                return "postgresql+psycopg://" + value[len("postgresql://") :]
        return value

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def resolved_policy_path(self) -> Path:
        path = Path(self.pbac_policy_path)
        if not path.is_absolute():
            return BASE_DIR / path
        return path


@lru_cache
def get_settings() -> Settings:
    return Settings()
