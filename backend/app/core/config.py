from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    APP_NAME: str = "AM Manager"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True

    # Database
    DATABASE_URL: str = "sqlite:///./am_manager.db"

    # JWT
    SECRET_KEY: str = "change-me-in-production-please-use-a-long-random-string"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # CORS
    CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "https://am-manager.kazelab.top",
        "https://am-manager.hms.lan",
    ]

    # Provisioned datasources — 启动时自动同步到 DB
    DATASOURCES: list[dict] = [
        {
            "name": "alertmanager",
            "source_type": "alertmanager",
            "description": "AlertManager (Prometheus 告警)",
            "config": {"url": "http://192.168.31.241:9093"},
            "is_enabled": True,
        },
        {
            "name": "prometheus",
            "source_type": "prometheus",
            "description": "Prometheus 时序库",
            "config": {"url": "http://192.168.31.71:9090"},
            "is_enabled": True,
        },
    ]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
