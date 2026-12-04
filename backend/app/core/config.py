from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Environment-driven application configuration."""

    app_name: str = "Docket"
    environment: str = "development"
    log_level: str = "INFO"

    jwt_secret_key: str = "dev-secret-change-before-production-32bytes"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    database_url: str = f"sqlite:///{(BASE_DIR / 'docket.db').as_posix()}"
    cors_origins: str = "http://localhost:5173,http://localhost:3000,http://localhost:8080"
    pbac_policy_path: str = str(BASE_DIR / "config" / "policies.yaml")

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
