import json
from typing import Optional, Any
from pydantic import field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # ===========================================================
    #  应用基础
    # ===========================================================
    APP_NAME: str = "AM Manager"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True

    # ===========================================================
    #  服务器
    # ===========================================================
    SERVER_HOST: str = "0.0.0.0"
    SERVER_PORT: int = 8000

    # ===========================================================
    #  数据库
    # ===========================================================
    DATABASE_URL: str = "sqlite:///./am_manager.db"

    # ===========================================================
    #  JWT
    # ===========================================================
    SECRET_KEY: str = "change-me-in-production-use-a-random-string-at-least-32-chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24h

    # ===========================================================
    #  CORS (逗号分隔字符串 → list)
    # ===========================================================
    CORS_ORIGINS_STR: str = "http://localhost:5173,http://localhost:3000,https://am-manager.kazelab.top,https://am-manager.hms.lan"

    @property
    def CORS_ORIGINS(self) -> list[str]:
        return [s.strip() for s in self.CORS_ORIGINS_STR.split(",") if s.strip()]

    # ===========================================================
    #  预置数据源 (JSON 数组)
    # ===========================================================
    DATASOURCES_JSON: str = (
        '[{"name":"alertmanager","source_type":"alertmanager",'
        '"description":"AlertManager","config":{"url":"http://192.168.31.241:9093"},"is_enabled":true},'
        '{"name":"prometheus","source_type":"prometheus",'
        '"description":"Prometheus","config":{"url":"http://192.168.31.71:9090"},"is_enabled":true}]'
    )

    @property
    def DATASOURCES(self) -> list[dict]:
        try:
            return json.loads(self.DATASOURCES_JSON)
        except json.JSONDecodeError:
            return []

    # ===========================================================
    #  系统设置 (可通过 API 修改，持久化到 settings_store.json)
    # ===========================================================
    ALERT_RETENTION_DAYS: int = 90
    AUTO_REFRESH_INTERVAL: int = 30
    MAX_ALERTS_PER_PAGE: int = 500
    ENABLE_WEBHOOK: bool = True
    WEBHOOK_URL: str = ""
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    agent_api_key: Optional[str] = None
    agent_endpoint: Optional[str] = None
    DATA_RETENTION_DAYS: int = 365
    NOTIFICATION_CHANNELS_STR: str = ""

    @property
    def NOTIFICATION_CHANNELS(self) -> list[str]:
        return [s.strip() for s in self.NOTIFICATION_CHANNELS_STR.split(",") if s.strip()]

    # ===========================================================
    #  默认用户种子 (JSON 数组)
    # ===========================================================
    SEED_USERS_JSON: str = (
        '[{"username":"admin","password":"admin123","role":"admin",'
        '"display_name":"系统管理员","email":"admin@am-manager.local"},'
        '{"username":"operator","password":"operator123","role":"operator",'
        '"display_name":"运维操作员","email":"operator@am-manager.local"},'
        '{"username":"viewer","password":"viewer123","role":"viewer",'
        '"display_name":"只读用户","email":"viewer@am-manager.local"}]'
    )

    @property
    def SEED_USERS(self) -> list[dict]:
        try:
            return json.loads(self.SEED_USERS_JSON)
        except json.JSONDecodeError:
            return []

    # ===========================================================
    #  Pydantic 配置
    # ===========================================================
    model_config = {
        "env_file": ".env",
        "env_file_encoding": "utf-8",
        "extra": "ignore",  # 忽略 .env 中未定义的键（如 VITE_）
    }


settings = Settings()
