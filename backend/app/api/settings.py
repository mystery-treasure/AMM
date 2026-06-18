import json
import os
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db, Base, engine
from app.core.auth import get_current_user, require_admin
from app.core.config import settings as cfg
from app.models.user import User
from app.schemas.settings import SystemSettings, SettingsUpdateRequest

router = APIRouter(prefix="/api/settings", tags=["settings"])

# 持久化文件路径（相对于 backend/ 目录）
_SETTINGS_FILE = Path(__file__).resolve().parent.parent.parent / "settings_store.json"

# 所有系统设置 key 及从 config 获取默认值的工厂
_SETTINGS_DEFAULTS = {
    "alert_retention_days": lambda: cfg.ALERT_RETENTION_DAYS,
    "auto_refresh_interval": lambda: cfg.AUTO_REFRESH_INTERVAL,
    "max_alerts_per_page": lambda: cfg.MAX_ALERTS_PER_PAGE,
    "enable_webhook": lambda: cfg.ENABLE_WEBHOOK,
    "webhook_url": lambda: cfg.WEBHOOK_URL,
    "smtp_host": lambda: cfg.SMTP_HOST,
    "smtp_port": lambda: cfg.SMTP_PORT,
    "smtp_user": lambda: cfg.SMTP_USER,
    "smtp_password": lambda: cfg.SMTP_PASSWORD,
    "smtp_from": lambda: cfg.SMTP_FROM,
    "agent_api_key": lambda: cfg.agent_api_key,
    "agent_endpoint": lambda: cfg.agent_endpoint,
    "data_retention_days": lambda: cfg.DATA_RETENTION_DAYS,
    "notification_channels": lambda: cfg.NOTIFICATION_CHANNELS,
}


def _load_settings() -> dict[str, Any]:
    """加载设置：JSON 文件优先，fallback 到 config 默认值"""
    store = {}
    # 1. 先填默认值（来自 .env）
    for key, factory in _SETTINGS_DEFAULTS.items():
        store[key] = factory()

    # 2. JSON 文件覆盖（运行期通过 API 修改的值）
    if _SETTINGS_FILE.exists():
        try:
            with open(_SETTINGS_FILE, "r") as f:
                overrides = json.load(f)
            for key in _SETTINGS_DEFAULTS:
                if key in overrides:
                    store[key] = overrides[key]
        except (json.JSONDecodeError, OSError):
            pass

    return store


def _save_settings(store: dict[str, Any]) -> None:
    """持久化当前设置到 JSON 文件"""
    payload = {key: store[key] for key in _SETTINGS_DEFAULTS}
    try:
        with open(_SETTINGS_FILE, "w") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
    except OSError:
        pass


# 模块加载时初始化
_settings_store: dict[str, Any] = _load_settings()


@router.get("", response_model=SystemSettings)
def get_settings(current_user: User = Depends(get_current_user)):
    """获取系统配置（默认值来自 .env，运行期修改持久化到 settings_store.json）"""
    return SystemSettings(**_settings_store)


@router.put("")
def update_settings(
    updates: list[SettingsUpdateRequest],
    current_user: User = Depends(require_admin),
):
    """更新系统配置（管理员权限，修改后持久化）"""
    for update in updates:
        if update.key in _settings_store:
            _settings_store[update.key] = update.value
    _save_settings(_settings_store)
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

    webhook_url = payload.get("webhook_url") or (_settings_store.get("agent_endpoint") or "")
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
                "Authorization": f"Bearer {_settings_store.get('agent_api_key') or ''}",
            },
        )
        resp.raise_for_status()
        return {"status": "ok", "workflow_id": workflow_id, "response": resp.json() if resp.text else {}}
    except httpx.HTTPError as e:
        return {"status": "error", "workflow_id": workflow_id, "message": str(e)}
