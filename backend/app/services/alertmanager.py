"""
AlertManager 集成服务
支持两种模式:
1. Webhook - AlertManager 主动推送
2. Pull - 定时拉取 AlertManager API
"""
import logging
import re
import httpx
from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.orm import Session

from app.models.alert import Alert, AlertSeverityEnum, AlertStatusEnum
from app.core.database import SessionLocal
import uuid
import hashlib

logger = logging.getLogger(__name__)

# URL 重写规则: 将 AlertManager 内部地址替换为外部可访问地址
# 格式: (正则匹配, 替换目标)
URL_REWRITE_RULES = [
    # Prometheus: http://<any-host>:9090/... → https://prometheus.kazelab.top/...
    (re.compile(r'https?://[^/]+:9090'), 'https://prometheus.kazelab.top'),
    # Grafana: http://<any-host>:3001/... → https://grafana.kazelab.top/...
    (re.compile(r'https?://[^/]+:3001'), 'https://grafana.kazelab.top'),
    # AlertManager: http://<any-host>:9093/... → https://prometheus.kazelab.top/...
    (re.compile(r'https?://[^/]+:9093'), 'https://prometheus.kazelab.top'),
]


def _rewrite_url(url: str) -> str:
    """将内部 URL 重写为外部可访问地址"""
    if not url:
        return url
    for pattern, replacement in URL_REWRITE_RULES:
        url = pattern.sub(replacement, url)
    return url

# AlertManager severity mapping
AM_SEVERITY_MAP = {
    "critical": AlertSeverityEnum.CRITICAL,
    "page": AlertSeverityEnum.CRITICAL,
    "warning": AlertSeverityEnum.WARNING,
    "info": AlertSeverityEnum.INFO,
    "none": AlertSeverityEnum.LOW,
}


def _parse_am_alert(am_alert: dict) -> dict:
    """Parse AlertManager alert format into our model"""
    labels = am_alert.get("labels", {})
    annotations = am_alert.get("annotations", {})
    am_status = am_alert.get("status", {})

    # Determine severity from labels
    severity_str = labels.get("severity", labels.get("alertname", "info"))

    return {
        "name": labels.get("alertname", annotations.get("summary", "Unknown Alert")),
        "fingerprint": am_alert.get("fingerprint", ""),
        "status": _map_status(am_status if isinstance(am_status, dict) else am_alert.get("status", "firing")),
        "severity": _map_severity(severity_str, labels),
        "source": "alertmanager",
        "source_type": "alertmanager",
        "message": annotations.get("summary", annotations.get("description", "")),
        "description": annotations.get("description", annotations.get("summary", "")),
        "url": am_alert.get("generatorURL", ""),
        "environment": labels.get("env", labels.get("environment", "production")),
        "service": labels.get("service", labels.get("job", "")),
        "labels": labels,
        "tags": list(labels.keys()) if labels else [],
        "silenced": bool(am_status.get("silencedBy", [])) if isinstance(am_status, dict) else False,
        "inhibited": bool(am_status.get("inhibitedBy", [])) if isinstance(am_status, dict) else False,
        "muted": bool(am_status.get("mutedBy", [])) if isinstance(am_status, dict) else False,
    }


def _map_status(status) -> AlertStatusEnum:
    """Map AlertManager status to our status - handles both string (webhook) and object (API)"""
    # AlertManager API returns: {"state": "active", ...}
    # AlertManager webhook returns: "firing" / "resolved"
    if isinstance(status, dict):
        state = status.get("state", "active")
    else:
        state = str(status)
    state = state.lower()
    if state in ("firing", "active"):
        return AlertStatusEnum.FIRING
    elif state == "resolved":
        return AlertStatusEnum.RESOLVED
    elif state == "suppressed":
        return AlertStatusEnum.SUPPRESSED
    return AlertStatusEnum.PENDING


def _map_severity(severity_str: str, labels: dict) -> AlertSeverityEnum:
    """Map severity from label"""
    severity_str = str(severity_str).lower()
    if "critical" in severity_str or "page" in severity_str:
        return AlertSeverityEnum.CRITICAL
    if "warning" in severity_str:
        return AlertSeverityEnum.WARNING
    if severity_str in ("info", "low"):
        return AlertSeverityEnum.INFO if severity_str == "info" else AlertSeverityEnum.LOW
    # Check other common severity label names
    for key in ["severity", "priority", "level"]:
        val = str(labels.get(key, "")).lower()
        if val in ("critical", "page"):
            return AlertSeverityEnum.CRITICAL
        if val == "high":
            return AlertSeverityEnum.HIGH
        if val == "warning":
            return AlertSeverityEnum.WARNING
    return AlertSeverityEnum.HIGH  # default


def _gen_fingerprint(data: dict) -> str:
    """Generate a stable fingerprint"""
    raw = f"{data.get('name','')}_{data.get('source','')}_{data.get('labels',{})}"
    return hashlib.sha256(raw.encode()).hexdigest()[:16]


def process_am_webhook(payload: dict):
    """处理 AlertManager webhook 推送"""
    db = SessionLocal()
    alerts = payload.get("alerts", [])
    ingested = 0

    try:
        for am_alert in alerts:
            parsed = _parse_am_alert(am_alert)
            fingerprint = parsed.get("fingerprint") or _gen_fingerprint(parsed)

            # Update existing or create new
            alert = db.query(Alert).filter(
                Alert.fingerprint == fingerprint
            ).order_by(Alert.last_received.desc()).first()

            status = parsed["status"]
            if alert:
                alert.status = status
                alert.last_received = datetime.now(timezone.utc)
                alert.labels = parsed["labels"]
                alert.message = parsed["message"]
                alert.description = parsed["description"]
                alert.url = _rewrite_url(parsed["url"])
                alert.silenced = parsed.get("silenced", False)
                alert.inhibited = parsed.get("inhibited", False)
                alert.muted = parsed.get("muted", False)
                if status == AlertStatusEnum.RESOLVED:
                    alert.status = AlertStatusEnum.RESOLVED
                elif alert.status == AlertStatusEnum.RESOLVED and status == AlertStatusEnum.FIRING:
                    alert.status = AlertStatusEnum.FIRING
            else:
                alert = Alert(
                    id=str(uuid.uuid4()),
                    fingerprint=fingerprint,
                    name=parsed["name"],
                    status=status,
                    severity=parsed["severity"],
                    source=parsed["source"],
                    source_type=parsed["source_type"],
                    message=parsed["message"],
                    description=parsed["description"],
                    url=_rewrite_url(parsed["url"]),
                    environment=parsed["environment"],
                    service=parsed["service"],
                    labels=parsed["labels"],
                    tags=parsed["tags"],
                    silenced=parsed.get("silenced", False),
                    inhibited=parsed.get("inhibited", False),
                    muted=parsed.get("muted", False),
                    last_received=datetime.now(timezone.utc),
                )
                db.add(alert)
            ingested += 1

        db.commit()
        logger.info(f"AlertManager webhook: ingested {ingested} alerts")
    except Exception as e:
        db.rollback()
        logger.error(f"AlertManager webhook error: {e}")
        raise
    finally:
        db.close()

    return ingested


async def pull_alertmanager(alerts_url: str, timeout: int = 10) -> int:
    """从 AlertManager API 拉取当前活跃告警"""
    db = SessionLocal()
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.get(alerts_url)
            resp.raise_for_status()
            am_alerts = resp.json()

        active_fingerprints = set()
        ingested = 0

        for am_alert in am_alerts:
            parsed = _parse_am_alert(am_alert)
            fingerprint = parsed.get("fingerprint") or _gen_fingerprint(parsed)
            active_fingerprints.add(fingerprint)

            alert = db.query(Alert).filter(
                Alert.fingerprint == fingerprint
            ).order_by(Alert.last_received.desc()).first()

            if alert:
                alert.status = parsed["status"]
                alert.last_received = datetime.now(timezone.utc)
                alert.labels = parsed["labels"]
                alert.message = parsed["message"]
                alert.description = parsed["description"]
                alert.url = _rewrite_url(parsed["url"])
                alert.silenced = parsed.get("silenced", False)
                alert.inhibited = parsed.get("inhibited", False)
                alert.muted = parsed.get("muted", False)
            else:
                alert = Alert(
                    id=str(uuid.uuid4()),
                    fingerprint=fingerprint,
                    name=parsed["name"],
                    status=parsed["status"],
                    severity=parsed["severity"],
                    source=parsed["source"],
                    source_type=parsed["source_type"],
                    message=parsed["message"],
                    description=parsed["description"],
                    url=_rewrite_url(parsed["url"]),
                    environment=parsed["environment"],
                    service=parsed["service"],
                    silenced=parsed.get("silenced", False),
                    inhibited=parsed.get("inhibited", False),
                    muted=parsed.get("muted", False),
                    labels=parsed["labels"],
                    tags=parsed["tags"],
                    last_received=datetime.now(timezone.utc),
                )
                db.add(alert)
            ingested += 1

        # Mark alerts no longer in AlertManager as resolved
        if active_fingerprints:
            stale = db.query(Alert).filter(
                Alert.source == "alertmanager",
                Alert.fingerprint.notin_(active_fingerprints),
                Alert.status == AlertStatusEnum.FIRING,
            ).all()
            for a in stale:
                a.status = AlertStatusEnum.RESOLVED

        db.commit()
        logger.info(f"AlertManager pull: synced {ingested} alerts, resolved {len(stale)}")
    except Exception as e:
        db.rollback()
        logger.error(f"AlertManager pull error: {e}")
        raise
    finally:
        db.close()

    return ingested
