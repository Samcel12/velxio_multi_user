import secrets
from functools import lru_cache
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Velxio Multi-User settings: OSS compile stack plus auth/DB fields.

    The upstream OSS split reduced this class to FRONTEND_URL only, which
    silently amputated the fork's auth/classroom/projects routers (their
    Settings reads raise AttributeError at runtime). The fields below
    restore them, named in snake_case the way every consumer reads them.
    Env vars match field names case-insensitively (SECRET_KEY,
    DATABASE_URL, ...), so the docker entrypoint exports are picked up
    directly despite extra="ignore".
    """

    # CORS: used by main.py to whitelist the SPA origin during local dev,
    # and by auth.py to decide whether cookies need the Secure flag.
    frontend_url: str = "http://localhost:5173"

    # JWT signing. Ephemeral fallback keeps dev servers booting; the
    # docker entrypoint persists a real key at $DATA_DIR/.secret_key and
    # exports SECRET_KEY, which wins over this default.
    secret_key: str = secrets.token_hex(32)
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    # Async SQLAlchemy. Default points at the container volume mount;
    # local runs and tests should set DATABASE_URL (see backend/tests).
    database_url: str = "sqlite+aiosqlite:////app/data/velxio.db"
    database_echo: bool = False
    database_pool_size: int = 5
    database_max_overflow: int = 10

    @property
    def FRONTEND_URL(self) -> str:
        """Legacy uppercase alias: upstream main.py reads settings.FRONTEND_URL."""
        return self.frontend_url

    # extra="ignore": tolerate legacy keys left over from pre-split .env
    # files so the image starts cleanly instead of crashing with
    # extra_forbidden.
    model_config = {
        "env_file": ".env",
        "env_file_encoding": "utf-8",
        "extra": "ignore",
    }


settings = Settings()


@lru_cache
def get_settings() -> Settings:
    return settings
