from pydantic import BaseModel
from typing import Optional


class SystemSettings(BaseModel):
    alert_retention_days: int = 90
    auto_refresh_interval: int = 30  # seconds
    max_alerts_per_page: int = 500
    enable_webhook: bool = True
    webhook_url: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    agent_api_key: Optional[str] = None
    agent_endpoint: Optional[str] = None
    data_retention_days: int = 365
    notification_channels: list[str] = []


class SettingsUpdateRequest(BaseModel):
    key: str
    value: str | int | bool | list | None
