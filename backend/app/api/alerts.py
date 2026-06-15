import uuid
import hashlib
import json
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, desc, asc, or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import get_current_user
from app.models.alert import Alert, AlertNote, AlertSeverityEnum, AlertStatusEnum
from app.models.user import User
from app.schemas.alert import (
    AlertDto, AlertListResponse, AlertNoteSchema,
    AlertUpdateStatusRequest, AlertDismissRequest,
    AlertBatchDismissRequest, AlertBatchStatusRequest,
    AlertNoteRequest, AlertQueryRequest, FacetDto, FacetOptionDto,
)

router = APIRouter(prefix="/api/alerts", tags=["alerts"])


def _get_fingerprint(data: dict) -> str:
    """Generate fingerprint from alert name + source"""
    key = f"{data.get('name', '')}_{data.get('source', '')}"
    return hashlib.sha256(key.encode()).hexdigest()[:16]


def _alert_to_dto(alert: Alert) -> AlertDto:
    return AlertDto(
        id=alert.id,
        fingerprint=alert.fingerprint,
        name=alert.name,
        status=AlertStatusEnum(alert.status.value) if alert.status else AlertStatusEnum.FIRING,
        severity=AlertSeverityEnum(alert.severity.value) if alert.severity else AlertSeverityEnum.INFO,
        source=alert.source or "",
        source_type=alert.source_type or "",
        message=alert.message or "",
        description=alert.description or "",
        url=alert.url or "",
        environment=alert.environment or "",
        service=alert.service or "",
        labels=alert.labels or {},
        tags=alert.tags or [],
        enrich_fields=alert.enrich_fields or {},
        assignee=alert.assignee or "",
        silenced=alert.silenced or False,
        inhibited=alert.inhibited or False,
        muted=alert.muted or False,
        dismissed=alert.dismissed or False,
        dismiss_reason=alert.dismiss_reason or "",
        dismiss_until=alert.dismiss_until,
        last_received=alert.last_received,
        created_at=alert.created_at,
        updated_at=alert.updated_at,
        notes=[AlertNoteSchema.model_validate(n) for n in (alert.notes or [])],
    )


@router.post("/ingest")
def ingest_alert(
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """接收外部告警推送"""
    fingerprint = payload.get("fingerprint") or _get_fingerprint(payload)
    alert_id = str(uuid.uuid4())

    severity_map = {
        "critical": AlertSeverityEnum.CRITICAL, "high": AlertSeverityEnum.HIGH,
        "warning": AlertSeverityEnum.WARNING, "info": AlertSeverityEnum.INFO,
        "low": AlertSeverityEnum.LOW,
    }

    alert = Alert(
        id=alert_id,
        fingerprint=fingerprint,
        name=payload.get("name", "Unnamed Alert"),
        status=AlertStatusEnum(payload.get("status", "firing")),
        severity=severity_map.get(payload.get("severity", "info"), AlertSeverityEnum.INFO),
        source=payload.get("source", "api"),
        source_type=payload.get("source_type", "custom"),
        message=payload.get("message", ""),
        description=payload.get("description", ""),
        url=payload.get("url", ""),
        environment=payload.get("environment", ""),
        service=payload.get("service", ""),
        labels=payload.get("labels", {}),
        tags=payload.get("tags", []),
        enrich_fields=payload.get("enrich_fields", {}),
        assignee=payload.get("assignee", ""),
        last_received=datetime.now(timezone.utc),
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return _alert_to_dto(alert)


@router.post("/query", response_model=AlertListResponse)
def query_alerts(
    query: AlertQueryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """查询告警列表 - 支持分页/排序/过滤"""
    base_q = db.query(Alert)

    # Filters
    if query.severity is not None:
        if not query.severity:
            base_q = base_q.filter(False)
        else:
            try:
                severities = [AlertSeverityEnum(s) for s in query.severity]
                base_q = base_q.filter(Alert.severity.in_(severities))
            except ValueError:
                pass

    if query.status is not None:
        if not query.status:
            base_q = base_q.filter(False)
        else:
            try:
                statuses = [AlertStatusEnum(s) for s in query.status]
                base_q = base_q.filter(Alert.status.in_(statuses))
            except ValueError:
                pass

    if query.source is not None:
        if not query.source:
            base_q = base_q.filter(False)
        else:
            base_q = base_q.filter(Alert.source.in_(query.source))

    if query.dismissed is not None:
        base_q = base_q.filter(Alert.dismissed == query.dismissed)

    if query.environment is not None:
        if not query.environment:
            base_q = base_q.filter(False)
        else:
            base_q = base_q.filter(Alert.environment.in_(query.environment))

    if query.service is not None:
        if not query.service:
            base_q = base_q.filter(False)
        else:
            base_q = base_q.filter(Alert.service.in_(query.service))

    if query.date_from:
        base_q = base_q.filter(Alert.last_received >= query.date_from)
    if query.date_to:
        base_q = base_q.filter(Alert.last_received <= query.date_to)

    # Search across multiple fields (like CEL)
    if query.search:
        search_term = f"%{query.search}%"
        base_q = base_q.filter(or_(
            Alert.name.ilike(search_term),
            Alert.message.ilike(search_term),
            Alert.description.ilike(search_term),
            Alert.source.ilike(search_term),
            Alert.service.ilike(search_term),
            Alert.fingerprint.ilike(search_term),
        ))

    # Get total count
    total = base_q.count()

    # Sorting
    sort_col = getattr(Alert, query.sort_by, Alert.last_received)
    if query.sort_dir == "asc":
        base_q = base_q.order_by(asc(sort_col))
    else:
        base_q = base_q.order_by(desc(sort_col))

    # Pagination
    offset = (query.page - 1) * query.page_size
    alerts = base_q.offset(offset).limit(query.page_size).all()

    return AlertListResponse(
        items=[_alert_to_dto(a) for a in alerts],
        total=total,
        page=query.page,
        page_size=query.page_size,
    )


@router.get("/{alert_id}", response_model=AlertDto)
def get_alert(
    alert_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="告警不存在")
    return _alert_to_dto(alert)


@router.put("/status", response_model=AlertDto)
def update_alert_status(
    req: AlertUpdateStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """更新告警状态"""
    query = db.query(Alert)
    if req.fingerprint:
        alert = query.filter(Alert.fingerprint == req.fingerprint).order_by(desc(Alert.last_received)).first()
    else:
        raise HTTPException(status_code=400, detail="需要提供 fingerprint")

    if not alert:
        raise HTTPException(status_code=404, detail="告警不存在")

    alert.status = AlertStatusEnum(req.status)
    if req.status == AlertStatusEnum.SUPPRESSED:
        alert.dismissed = True
    elif alert.dismissed:
        alert.dismissed = False
        alert.dismiss_reason = ""

    # Add note if provided
    if req.note:
        note = AlertNote(
            alert_id=alert.id,
            content=req.note,
            author=current_user.username,
        )
        db.add(note)

    db.commit()
    db.refresh(alert)
    return _alert_to_dto(alert)


@router.post("/dismiss")
def dismiss_alert(
    req: AlertDismissRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """关闭(静默)告警"""
    alert = db.query(Alert).filter(
        Alert.fingerprint == req.fingerprint
    ).order_by(desc(Alert.last_received)).first()

    if not alert:
        raise HTTPException(status_code=404, detail="告警不存在")

    alert.dismissed = True
    alert.dismiss_reason = req.reason
    alert.dismiss_until = req.dismiss_until
    db.commit()
    return {"status": "ok", "fingerprint": req.fingerprint}


@router.post("/batch-dismiss")
def batch_dismiss_alerts(
    req: AlertBatchDismissRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """批量关闭告警"""
    count = 0
    for fp in req.fingerprints:
        alert = db.query(Alert).filter(
            Alert.fingerprint == fp
        ).order_by(desc(Alert.last_received)).first()
        if alert:
            alert.dismissed = True
            alert.dismiss_reason = req.reason
            count += 1
    db.commit()
    return {"status": "ok", "dismissed_count": count}


@router.post("/note")
def add_alert_note(
    req: AlertNoteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """添加告警备注"""
    alert = db.query(Alert).filter(
        Alert.fingerprint == req.fingerprint
    ).order_by(desc(Alert.last_received)).first()

    if not alert:
        raise HTTPException(status_code=404, detail="告警不存在")

    note = AlertNote(
        alert_id=alert.id,
        content=req.content,
        author=req.author or current_user.username,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return AlertNoteSchema.model_validate(note)


@router.post("/restore")
def restore_alert(
    req: AlertDismissRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """恢复已关闭的告警"""
    alert = db.query(Alert).filter(
        Alert.fingerprint == req.fingerprint
    ).order_by(desc(Alert.last_received)).first()

    if not alert:
        raise HTTPException(status_code=404, detail="告警不存在")

    alert.dismissed = False
    alert.dismiss_reason = ""
    alert.dismiss_until = None
    db.commit()
    return {"status": "ok", "fingerprint": req.fingerprint}


@router.post("/batch-status")
def batch_update_status(
    req: AlertBatchStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """批量更新告警状态"""
    count = 0
    for fp in req.fingerprints:
        alert = db.query(Alert).filter(
            Alert.fingerprint == fp
        ).order_by(desc(Alert.last_received)).first()
        if alert:
            alert.status = AlertStatusEnum(req.status)
            if req.status == AlertStatusEnum.SUPPRESSED:
                alert.dismissed = True
            elif alert.dismissed:
                alert.dismissed = False
                alert.dismiss_reason = ""
            # Add note if provided
            if req.note:
                note = AlertNote(
                    alert_id=alert.id,
                    content=req.note,
                    author=current_user.username,
                )
                db.add(note)
            count += 1
    db.commit()
    return {"status": "ok", "updated_count": count}


@router.post("/workflows/run")
def run_workflow(
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """执行工作流(透传到配置的 webhook 端点)"""
    import httpx
    from app.core.config import settings

    webhook_url = payload.get("webhook_url") or (settings.agent_endpoint or "")
    if not webhook_url:
        raise HTTPException(status_code=400, detail="未配置工作流端点")

    # Load alert data if fingerprint provided
    alert_data = None
    if payload.get("fingerprint"):
        alert = db.query(Alert).filter(
            Alert.fingerprint == payload["fingerprint"]
        ).order_by(desc(Alert.last_received)).first()
        if alert:
            alert_data = _alert_to_dto(alert).model_dump(mode='json')

    context = {
        "alert": alert_data,
        "fingerprint": payload.get("fingerprint"),
        "action": payload.get("action", "manual_run"),
        "inputs": payload.get("inputs", {}),
        "triggered_by": current_user.username,
        "timestamp": datetime.now(timezone.utc).isoformat(),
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
        return {"status": "ok", "workflow_response": resp.json() if resp.text else {}}
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=f"工作流执行失败: {str(e)}")


@router.delete("/{alert_id}")
def delete_alert(
    alert_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="告警不存在")
    db.delete(alert)
    db.commit()
    return {"status": "ok"}


# ===== Facets =====

@router.get("/facets/list", response_model=list[FacetDto])
def get_alert_facets(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """获取告警统计面板数据"""
    facets = []

    # Severity facet
    severity_query = db.query(
        Alert.severity, func.count(Alert.id)
    ).group_by(Alert.severity).all()
    facets.append(FacetDto(
        id="severity",
        name="严重程度",
        property_path="severity",
        options=[
            FacetOptionDto(label=s.value, value=s.value, count=c)
            for s, c in severity_query if s
        ]
    ))

    # Status facet
    status_query = db.query(
        Alert.status, func.count(Alert.id)
    ).group_by(Alert.status).all()
    facets.append(FacetDto(
        id="status",
        name="状态",
        property_path="status",
        options=[
            FacetOptionDto(label=s.value, value=s.value, count=c)
            for s, c in status_query if s
        ]
    ))

    # Source facet
    source_query = db.query(
        Alert.source, func.count(Alert.id)
    ).filter(Alert.source != "").group_by(Alert.source).all()
    facets.append(FacetDto(
        id="source",
        name="数据源",
        property_path="source",
        options=[
            FacetOptionDto(label=s or "unknown", value=s or "unknown", count=c)
            for s, c in source_query
        ]
    ))

    # Dismissed facet - always return both options
    dismissed_counts = dict(
        db.query(Alert.dismissed, func.count(Alert.id)).group_by(Alert.dismissed).all()
    )
    facets.append(FacetDto(
        id="dismissed",
        name="是否关闭",
        property_path="dismissed",
        options=[
            FacetOptionDto(label="已关闭", value="true", count=dismissed_counts.get(True, 0)),
            FacetOptionDto(label="活跃", value="false", count=dismissed_counts.get(False, 0)),
        ]
    ))

    # Environment facet
    env_query = db.query(
        Alert.environment, func.count(Alert.id)
    ).filter(Alert.environment != "").group_by(Alert.environment).all()
    if env_query:
        facets.append(FacetDto(
            id="environment",
            name="环境",
            property_path="environment",
            options=[
                FacetOptionDto(label=e or "unknown", value=e or "unknown", count=c)
                for e, c in env_query
            ]
        ))

    # Service facet
    svc_query = db.query(
        Alert.service, func.count(Alert.id)
    ).filter(Alert.service != "").group_by(Alert.service).all()
    if svc_query:
        facets.append(FacetDto(
            id="service",
            name="服务",
            property_path="service",
            options=[
                FacetOptionDto(label=s or "unknown", value=s or "unknown", count=c)
                for s, c in svc_query
            ]
        ))

    return facets


@router.get("/stats/overview")
def get_alert_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """获取告警概览统计"""
    total = db.query(func.count(Alert.id)).scalar() or 0
    firing = db.query(func.count(Alert.id)).filter(
        Alert.status == AlertStatusEnum.FIRING
    ).scalar() or 0
    acknowledged = db.query(func.count(Alert.id)).filter(
        Alert.status == AlertStatusEnum.ACKNOWLEDGED
    ).scalar() or 0
    resolved = db.query(func.count(Alert.id)).filter(
        Alert.status == AlertStatusEnum.RESOLVED
    ).scalar() or 0
    critical = db.query(func.count(Alert.id)).filter(
        Alert.severity == AlertSeverityEnum.CRITICAL
    ).scalar() or 0
    dismissed = db.query(func.count(Alert.id)).filter(
        Alert.dismissed == True
    ).scalar() or 0

    # Alerts in last 24h
    last_24h = db.query(func.count(Alert.id)).filter(
        Alert.last_received >= func.datetime('now', '-1 day')
    ).scalar() or 0

    return {
        "total": total,
        "firing": firing,
        "acknowledged": acknowledged,
        "resolved": resolved,
        "critical": critical,
        "dismissed": dismissed,
        "last_24h": last_24h,
    }


# ===== Webhook & Pull 接收 =====

@router.post("/webhook/alertmanager")
def webhook_alertmanager(
    payload: dict,
):
    """接收 AlertManager webhook 推送 (public, no auth required)"""
    from app.services.alertmanager import process_am_webhook
    try:
        count = process_am_webhook(payload)
        return {"status": "ok", "ingested": count}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"处理失败: {str(e)}")


@router.post("/webhook/generic")
def webhook_generic(
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """通用 webhook 接收 - 自动转换为告警"""
    import hashlib

    # Simple mapping: try common webhook fields
    fingerprint = payload.get("fingerprint") or hashlib.sha256(
        json.dumps(payload).encode()
    ).hexdigest()[:16]

    severity_map = {
        "critical": AlertSeverityEnum.CRITICAL, "high": AlertSeverityEnum.HIGH,
        "warning": AlertSeverityEnum.WARNING, "info": AlertSeverityEnum.INFO,
        "low": AlertSeverityEnum.LOW,
    }

    alert = Alert(
        id=str(uuid.uuid4()),
        fingerprint=fingerprint,
        name=payload.get("name", payload.get("title", "Webhook Alert")),
        status=AlertStatusEnum(payload.get("status", "firing")),
        severity=severity_map.get(
            str(payload.get("severity", "info")).lower(), AlertSeverityEnum.INFO
        ),
        source=payload.get("source", "webhook"),
        source_type=payload.get("source_type", "generic"),
        message=payload.get("message", payload.get("description", "")),
        description=payload.get("description", payload.get("message", "")),
        url=payload.get("url", ""),
        environment=payload.get("environment", payload.get("env", "")),
        service=payload.get("service", ""),
        labels=payload.get("labels", {}),
        tags=payload.get("tags", []),
        last_received=datetime.now(timezone.utc),
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return {"status": "ok", "id": alert.id, "fingerprint": fingerprint}


@router.post("/pull/alertmanager")
def pull_from_alertmanager(
    payload: dict,
    current_user: User = Depends(get_current_user),
):
    """手动触发从 AlertManager API 拉取告警"""
    from app.services.alertmanager import pull_alertmanager
    import asyncio

    url = payload.get("url", "")
    if not url:
        raise HTTPException(status_code=400, detail="需要提供 AlertManager URL")

    try:
        count = asyncio.run(pull_alertmanager(url))
        return {"status": "ok", "synced": count}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"拉取失败: {str(e)}")
