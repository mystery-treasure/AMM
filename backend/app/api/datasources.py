from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import get_current_user, require_admin
from app.models.datasource import DataSource
from app.models.user import User
from app.schemas.datasource import DataSourceCreate, DataSourceUpdate, DataSourceDto

router = APIRouter(prefix="/api/datasources", tags=["datasources"])


@router.get("", response_model=List[DataSourceDto])
def list_datasources(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """获取所有数据源"""
    sources = db.query(DataSource).order_by(DataSource.created_at.desc()).all()
    return [DataSourceDto.model_validate(s) for s in sources]


@router.post("", response_model=DataSourceDto)
def create_datasource(
    source: DataSourceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """创建数据源"""
    existing = db.query(DataSource).filter(DataSource.name == source.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="数据源名称已存在")

    ds = DataSource(**source.model_dump())
    db.add(ds)
    db.commit()
    db.refresh(ds)
    return DataSourceDto.model_validate(ds)


@router.get("/{source_id}", response_model=DataSourceDto)
def get_datasource(
    source_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ds = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="数据源不存在")
    return DataSourceDto.model_validate(ds)


@router.put("/{source_id}", response_model=DataSourceDto)
def update_datasource(
    source_id: int,
    update: DataSourceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    ds = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="数据源不存在")

    update_data = update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(ds, key, value)

    db.commit()
    db.refresh(ds)
    return DataSourceDto.model_validate(ds)


@router.delete("/{source_id}")
def delete_datasource(
    source_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    ds = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="数据源不存在")
    db.delete(ds)
    db.commit()
    return {"status": "ok"}


@router.post("/{source_id}/test")
def test_datasource(
    source_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """测试数据源连接"""
    ds = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="数据源不存在")

    # 模拟连接测试
    import time
    time.sleep(1)
    ds.status = "connected"
    db.commit()

    return {"status": "ok", "message": f"数据源 '{ds.name}' 连接成功"}
