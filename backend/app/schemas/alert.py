from pydantic import BaseModel, Field
from typing import Optional, Any
from datetime import datetime
from enum import Enum


class AlertSeverity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    WARNING = "warning"
    INFO = "info"
    LOW = "low"


class AlertStatusEnum(str, Enum):
    FIRING = "firing"
    RESOLVED = "resolved"
    ACKNOWLEDGED = "acknowledged"
    SUPPRESSED = "suppressed"
    PENDING = "pending"


class AlertNoteSchema(BaseModel):
    id: int
    alert_id: str
    content: str
    author: str
    created_at: datetime

    class Config:
        from_attributes = True


class AlertDto(BaseModel):
    id: str
    fingerprint: str
    name: str
    status: AlertStatusEnum
    severity: AlertSeverity
    source: str = ""
    source_type: str = ""
    message: str = ""
    description: str = ""
    url: str = ""
    environment: str = ""
    service: str = ""
    labels: dict = {}
    tags: list = []
    enrich_fields: dict = {}
    assignee: str = ""
    silenced: bool = False
    inhibited: bool = False
    muted: bool = False
    dismissed: bool = False
    dismiss_reason: str = ""
    dismiss_until: Optional[datetime] = None
    last_received: datetime
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    notes: list[AlertNoteSchema] = []

    class Config:
        from_attributes = True


class AlertListResponse(BaseModel):
    items: list[AlertDto]
    total: int
    page: int
    page_size: int


class AlertUpdateStatusRequest(BaseModel):
    status: AlertStatusEnum
    fingerprint: Optional[str] = None
    note: str = ""


class AlertDismissRequest(BaseModel):
    fingerprint: str
    reason: str = ""
    dismiss_until: Optional[datetime] = None


class AlertBatchDismissRequest(BaseModel):
    fingerprints: list[str]
    reason: str = ""
    dismiss_until: Optional[datetime] = None


class AlertBatchStatusRequest(BaseModel):
    fingerprints: list[str]
    status: AlertStatusEnum
    note: str = ""


class AlertNoteRequest(BaseModel):
    fingerprint: str
    content: str
    author: str = "system"


class FacetOptionDto(BaseModel):
    label: str
    value: str | int
    count: int


class FacetDto(BaseModel):
    id: str
    name: str
    property_path: str
    options: list[FacetOptionDto]


class AlertQueryRequest(BaseModel):
    search: Optional[str] = None  # CEL-style free text search
    severity: Optional[list[str]] = None
    status: Optional[list[str]] = None
    source: Optional[list[str]] = None
    dismissed: Optional[bool] = None
    environment: Optional[list[str]] = None
    service: Optional[list[str]] = None
    date_from: Optional[datetime] = None
    date_to: Optional[datetime] = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=50, ge=1, le=500)
    sort_by: str = "last_received"
    sort_dir: str = "desc"
