from typing import Any, Dict

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db, Base, engine
from app.core.auth import get_current_user, require_admin
from app.models.user import User
from app.schemas.settings import SystemSettings, SettingsUpdateRequest

router = APIRouter(prefix="/api/settings", tags=["settings"])

# In-memory settings store (use DB in production)
_settings_store: Dict[str, Any] = {
    "alert_retention_days": 90,
    "auto_refresh_interval": 30,
    "max_alerts_per_page": 500,
    "enable_webhook": True,
    "webhook_url": "",
    "smtp_host": "",
    "smtp_port": 587,
    "smtp_user": "",
    "smtp_password": "",
    "smtp_from": "",
    "agent_api_key": None,
    "agent_endpoint": None,
    "data_retention_days": 365,
    "notification_channels": [],
}


@router.get("", response_model=SystemSettings)
def get_settings(current_user: User = Depends(get_current_user)):
    """获取系统配置"""
    return SystemSettings(**_settings_store)


@router.put("")
def update_settings(
    updates: list[SettingsUpdateRequest],
    current_user: User = Depends(require_admin),
):
    """更新系统配置"""
    for update in updates:
        _settings_store[update.key] = update.value
    return {"status": "ok", "settings": _settings_store}


@router.get("/health")
def health_check():
    """系统健康检查"""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_status = "healthy"
    except Exception:
        db_status = "unhealthy"

    return {
        "status": "ok",
        "database": db_status,
        "version": "1.0.0",
    }
