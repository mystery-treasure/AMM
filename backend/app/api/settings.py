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


# ===== Workflows =====

@router.get("/workflows")
def list_workflows(current_user: User = Depends(get_current_user)):
    """列出可用工作流"""
    workflows = [
        {
            "id": "ack_and_enrich",
            "name": "确认并富化",
            "description": "自动确认告警 + 调用 AI 补充上下文信息",
            "webhook_url": _settings_store.get("agent_endpoint") or "",
            "enabled": True,
            "triggers": ["manual", "alert"],
            "created_by": "system",
        },
        {
            "id": "notify_dingtalk",
            "name": "钉钉通知",
            "description": "通过 Webhook 发送钉钉告警通知",
            "webhook_url": "",
            "enabled": True,
            "triggers": ["manual"],
            "created_by": "system",
        },
        {
            "id": "notify_feishu",
            "name": "飞书通知",
            "description": "通过 Webhook 发送飞书告警通知",
            "webhook_url": "",
            "enabled": True,
            "triggers": ["manual"],
            "created_by": "system",
        },
        {
            "id": "restart_service",
            "name": "重启服务",
            "description": "SSH 到目标主机执行 systemctl restart",
            "webhook_url": "",
            "enabled": True,
            "triggers": ["manual"],
            "created_by": "system",
        },
        {
            "id": "scale_up",
            "name": "扩容",
            "description": "自动扩容目标服务实例数量",
            "webhook_url": "",
            "enabled": True,
            "triggers": ["manual"],
            "created_by": "system",
        },
        {
            "id": "rollback",
            "name": "回滚",
            "description": "回滚最近一次部署",
            "webhook_url": "",
            "enabled": True,
            "triggers": ["manual"],
            "created_by": "system",
        },
    ]
    return workflows


@router.post("/workflows/{workflow_id}/run")
def run_workflow_by_id(
    workflow_id: str,
    payload: dict,
    current_user: User = Depends(get_current_user),
):
    """执行指定工作流（透传到配置的 webhook 端点）"""
    import httpx
    from app.core.config import settings

    webhook_url = payload.get("webhook_url") or (settings.agent_endpoint or "")
    if not webhook_url:
        return {
            "status": "ok",
            "message": f"工作流 '{workflow_id}' 已记录（无远程端点配置）",
            "workflow_id": workflow_id,
            "triggered_by": current_user.username,
        }

    context = {
        "workflow_id": workflow_id,
        "fingerprint": payload.get("fingerprint"),
        "inputs": payload.get("inputs", {}),
        "triggered_by": current_user.username,
    }

    try:
        resp = httpx.post(
            webhook_url,
            json=context,
            timeout=30.0,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {settings.agent_api_key or ''}",
            },
        )
        resp.raise_for_status()
        return {"status": "ok", "workflow_id": workflow_id, "response": resp.json() if resp.text else {}}
    except httpx.HTTPError as e:
        return {"status": "error", "workflow_id": workflow_id, "message": str(e)}
