from pydantic import BaseModel
from typing import Optional, Any
from datetime import datetime


class DataSourceBase(BaseModel):
    name: str
    source_type: str
    description: str = ""
    config: dict = {}


class DataSourceCreate(DataSourceBase):
    pass


class DataSourceUpdate(BaseModel):
    name: Optional[str] = None
    source_type: Optional[str] = None
    description: Optional[str] = None
    config: Optional[dict] = None
    is_enabled: Optional[bool] = None


class DataSourceDto(DataSourceBase):
    id: int
    is_enabled: bool
    status: str
    last_sync_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
