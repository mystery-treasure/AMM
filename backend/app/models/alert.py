from sqlalchemy import Column, String, Integer, Boolean, DateTime, JSON, ForeignKey, Text, Enum as SAEnum, func
from sqlalchemy.orm import relationship
import enum

from app.core.database import Base


class AlertStatusEnum(str, enum.Enum):
    FIRING = "firing"
    RESOLVED = "resolved"
    ACKNOWLEDGED = "acknowledged"
    SUPPRESSED = "suppressed"
    PENDING = "pending"


class AlertSeverityEnum(str, enum.Enum):
    CRITICAL = "critical"
    HIGH = "high"
    WARNING = "warning"
    INFO = "info"
    LOW = "low"


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(String(64), primary_key=True)
    fingerprint = Column(String(64), nullable=False, index=True)
    name = Column(String(500), nullable=False)
    status = Column(SAEnum(AlertStatusEnum), default=AlertStatusEnum.FIRING, index=True)
    severity = Column(SAEnum(AlertSeverityEnum), default=AlertSeverityEnum.INFO, index=True)
    source = Column(String(200), default="", index=True)
    source_type = Column(String(100), default="")
    message = Column(Text, default="")
    description = Column(Text, default="")
    url = Column(String(1024), default="")
    environment = Column(String(100), default="")
    service = Column(String(200), default="")
    labels = Column(JSON, default=dict)
    tags = Column(JSON, default=list)
    enrich_fields = Column(JSON, default=dict)
    assignee = Column(String(200), default="")

    silenced = Column(Boolean, default=False)
    inhibited = Column(Boolean, default=False)
    muted = Column(Boolean, default=False)

    dismissed = Column(Boolean, default=False, index=True)
    dismiss_reason = Column(Text, default="")
    dismiss_until = Column(DateTime, nullable=True)

    last_received = Column(DateTime, nullable=False, index=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    notes = relationship("AlertNote", back_populates="alert", cascade="all, delete-orphan")


class AlertNote(Base):
    __tablename__ = "alert_notes"

    id = Column(Integer, primary_key=True, autoincrement=True)
    alert_id = Column(String(64), ForeignKey("alerts.id"), nullable=False)
    content = Column(Text, nullable=False)
    author = Column(String(200), default="system")
    created_at = Column(DateTime, server_default=func.now())

    alert = relationship("Alert", back_populates="notes")
