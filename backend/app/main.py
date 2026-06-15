from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import init_db, engine, Base
from app.api import alerts, datasources, auth, users, settings as settings_api
from app.models.user import User
from app.core.auth import get_password_hash


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    init_db()
    _seed_default_data()
    _sync_datasources()
    print(f"  AM Manager API 启动成功!")
    print(f"  文档地址: http://localhost:8000/docs")
    yield
    # Shutdown
    pass


def _sync_datasources():
    """同步配置文件中的datasource到DB（配置即真相）"""
    from app.core.database import SessionLocal
    from app.models.datasource import DataSource

    db = SessionLocal()
    try:
        # 校验配置
        for i, ds_config in enumerate(settings.DATASOURCES):
            if "name" not in ds_config:
                raise ValueError(f"DATASOURCES[{i}] 缺少必填字段 'name'")
            if "source_type" not in ds_config:
                raise ValueError(f"DATASOURCES[{i}] 缺少必填字段 'source_type'")

        configured_names = {ds["name"] for ds in settings.DATASOURCES}
        existing = {ds.name: ds for ds in db.query(DataSource).all()}

        for ds_config in settings.DATASOURCES:
            if ds_config["name"] in existing:
                ds = existing[ds_config["name"]]
                if not ds.provisioned:
                    print(f"  [skip] {ds.name} 是手动添加的，跳过覆盖")
                    continue
                # 更新已有 provisioned
                ds.source_type = ds_config["source_type"]
                ds.description = ds_config.get("description", "")
                ds.config = ds_config.get("config", {})
                ds.is_enabled = ds_config.get("is_enabled", True)
                print(f"  [update] {ds.name}")
            else:
                ds = DataSource(
                    name=ds_config["name"],
                    source_type=ds_config["source_type"],
                    description=ds_config.get("description", ""),
                    config=ds_config.get("config", {}),
                    is_enabled=ds_config.get("is_enabled", True),
                    status="disconnected",
                    provisioned=True,
                )
                db.add(ds)
                print(f"  [create] {ds_config['name']}")

        # 只删除配置管且已移除的
        for name, ds in existing.items():
            if name not in configured_names and ds.provisioned:
                print(f"  [delete] {name}")
                db.delete(ds)

        db.commit()
        print(f"  Datasources synced: {len(settings.DATASOURCES)} configured")
    except Exception as e:
        db.rollback()
        print(f"  Datasource sync failed: {e}")
    finally:
        db.close()


def _seed_default_data():
    """创建默认管理员账户和内置角色"""
    from app.core.database import SessionLocal
    db = SessionLocal()
    try:
        # Create admin user if not exists
        admin = db.query(User).filter(User.username == "admin").first()
        if not admin:
            admin = User(
                username="admin",
                email="admin@am-manager.local",
                hashed_password=get_password_hash("admin123"),
                display_name="系统管理员",
                role="admin",
            )
            db.add(admin)
            db.commit()
            print("  已创建默认管理员: admin / admin123")

        # Create demo operator
        operator = db.query(User).filter(User.username == "operator").first()
        if not operator:
            operator = User(
                username="operator",
                email="operator@am-manager.local",
                hashed_password=get_password_hash("operator123"),
                display_name="运维操作员",
                role="operator",
            )
            db.add(operator)
            db.commit()

        # Create demo viewer
        viewer = db.query(User).filter(User.username == "viewer").first()
        if not viewer:
            viewer = User(
                username="viewer",
                email="viewer@am-manager.local",
                hashed_password=get_password_hash("viewer123"),
                display_name="只读用户",
                role="viewer",
            )
            db.add(viewer)
            db.commit()

        # Demo data disabled - use real AlertManager data instead
        # _seed_demo_alerts(db)

    finally:
        db.close()


def _seed_demo_alerts(db):
    """注入演示告警数据"""
    from app.models.alert import Alert, AlertSeverityEnum, AlertStatusEnum
    from datetime import datetime, timezone, timedelta
    import uuid

    existing = db.query(Alert).first()
    if existing:
        return

    demo_alerts = [
        {
            "name": "生产环境 API 服务响应时间过高",
            "severity": AlertSeverityEnum.CRITICAL,
            "status": AlertStatusEnum.FIRING,
            "source": "prometheus",
            "message": "P99 延迟超过 2000ms，当前值: 3500ms",
            "environment": "production",
            "service": "api-gateway",
            "labels": {"team": "backend", "region": "us-east-1"},
        },
        {
            "name": "数据库连接池耗尽",
            "severity": AlertSeverityEnum.CRITICAL,
            "status": AlertStatusEnum.FIRING,
            "source": "postgresql",
            "message": "连接数达到最大限制 200，活跃连接: 195",
            "environment": "production",
            "service": "database",
            "labels": {"instance": "db-primary-01"},
        },
        {
            "name": "Redis 内存使用率过高",
            "severity": AlertSeverityEnum.HIGH,
            "status": AlertStatusEnum.FIRING,
            "source": "redis",
            "message": "内存使用率 85%，已接近 maxmemory 限制",
            "environment": "production",
            "service": "cache",
            "labels": {"instance": "redis-cluster-01"},
        },
        {
            "name": "Nginx 5xx 错误率上升",
            "severity": AlertSeverityEnum.HIGH,
            "status": AlertStatusEnum.ACKNOWLEDGED,
            "source": "elasticsearch",
            "message": "5xx 错误率达到 5%，正常阈值 1%",
            "environment": "production",
            "service": "nginx",
            "labels": {"host": "lb-01"},
        },
        {
            "name": "磁盘空间不足",
            "severity": AlertSeverityEnum.WARNING,
            "status": AlertStatusEnum.FIRING,
            "source": "prometheus",
            "message": "磁盘使用率 92%，预计 2 小时内耗尽",
            "environment": "staging",
            "service": "storage",
            "labels": {"mount": "/data"},
        },
        {
            "name": "Kubernetes Pod 频繁重启",
            "severity": AlertSeverityEnum.WARNING,
            "status": AlertStatusEnum.FIRING,
            "source": "kibana",
            "message": "Pod payment-svc 在过去 10 分钟内重启 5 次",
            "environment": "production",
            "service": "payment",
            "labels": {"namespace": "production", "pod": "payment-svc-7d8f"},
        },
        {
            "name": "SSL 证书即将过期",
            "severity": AlertSeverityEnum.WARNING,
            "status": AlertStatusEnum.ACKNOWLEDGED,
            "source": "custom",
            "message": "api.example.com 证书将在 7 天后过期",
            "environment": "production",
            "service": "ssl-monitor",
            "labels": {"domain": "api.example.com"},
        },
        {
            "name": "消息队列积压",
            "severity": AlertSeverityEnum.INFO,
            "status": AlertStatusEnum.FIRING,
            "source": "rabbitmq",
            "message": "队列 order.process 积压 5000 条消息",
            "environment": "staging",
            "service": "message-queue",
            "labels": {"queue": "order.process"},
        },
        {
            "name": "CDN 节点异常",
            "severity": AlertSeverityEnum.LOW,
            "status": AlertStatusEnum.RESOLVED,
            "source": "cloudwatch",
            "message": "亚太节点延迟增加，已自动切换",
            "environment": "production",
            "service": "cdn",
            "labels": {"region": "ap-southeast-1"},
        },
        {
            "name": "备份任务失败",
            "severity": AlertSeverityEnum.HIGH,
            "status": AlertStatusEnum.FIRING,
            "source": "custom",
            "message": "每日数据库备份任务执行失败，错误: 存储空间不足",
            "environment": "production",
            "service": "backup",
            "labels": {"schedule": "daily"},
        },
        {
            "name": "CPU 使用率持续走高",
            "severity": AlertSeverityEnum.WARNING,
            "status": AlertStatusEnum.SUPPRESSED,
            "source": "prometheus",
            "message": "CPU 使用率连续 30 分钟超过 80%",
            "environment": "staging",
            "service": "compute",
            "labels": {"instance_type": "c5.xlarge"},
        },
        {
            "name": "OOM Killer 事件",
            "severity": AlertSeverityEnum.CRITICAL,
            "status": AlertStatusEnum.RESOLVED,
            "source": "kibana",
            "message": "进程 java-1 被 OOM Killer 终止",
            "environment": "production",
            "service": "analytics",
            "labels": {"host": "node-05"},
        },
    ]

    now = datetime.now(timezone.utc)
    for i, data in enumerate(demo_alerts):
        key = f"{data['name']}_{data['source']}"
        import hashlib
        fp = hashlib.sha256(key.encode()).hexdigest()[:16]

        alert = Alert(
            id=str(uuid.uuid4()),
            fingerprint=fp,
            name=data["name"],
            severity=data["severity"],
            status=data["status"],
            source=data["source"],
            message=data["message"],
            environment=data["environment"],
            service=data["service"],
            labels=data["labels"],
            last_received=now - timedelta(minutes=i * 15),
            dismissed=data.get("dismissed", False),
            assignee=data.get("assignee", ""),
        )
        db.add(alert)

    db.commit()
    print(f"  已注入 {len(demo_alerts)} 条演示告警数据")


def create_app() -> FastAPI:
    app = FastAPI(
        title="AM Manager - AIOPS 管理系统",
        description="个人告警管理与自动化运维平台",
        version="1.0.0",
        lifespan=lifespan,
    )

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register routers
    app.include_router(auth.router)
    app.include_router(alerts.router)
    app.include_router(datasources.router)
    app.include_router(users.router)
    app.include_router(settings_api.router)

    return app


app = create_app()
