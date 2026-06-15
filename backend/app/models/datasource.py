from sqlalchemy import Column, Integer, String, Boolean, DateTime, JSON, func

from app.core.database import Base


class DataSource(Base):
    __tablename__ = "datasources"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(200), nullable=False, unique=True)
    source_type = Column(String(100), nullable=False)  # prometheus, elasticsearch, webhook, custom
    description = Column(String(500), default="")
    config = Column(JSON, default=dict)
    is_enabled = Column(Boolean, default=True)
    provisioned = Column(Boolean, default=False)  # True=配置管，False=手动加
    last_sync_at = Column(DateTime, nullable=True)
    status = Column(String(50), default="disconnected")  # connected, disconnected, error
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
