# AM Manager — 配置说明

> **一份 `.env` 搞定全部配置。** `cp .env.example .env` → 改几个值 → `./start-backend.sh && ./start-frontend.sh` → 完。

---

## 部署架构

```
浏览器 ──https──▶ nginx (:443) ──┬── /api/* ──▶ backend  (:8102)
                                 └── /*     ──▶ frontend (:5173)
```

| 组件 | 内部端口 | nginx 配置 |
|------|----------|------------|
| 后端 (FastAPI) | `8102` | `production/live/nginx/am-manager.hms.lan.conf` |
| 前端 (Vite) | `5173` | 同上 |
| 访问地址 | — | `https://am-manager.hms.lan` / `https://am-manager.kazelab.top` |

---

## `.env` 配置项速查（54 行，全部有默认值）

### 应用基础

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `APP_NAME` | `AM Manager` | Swagger 标题 |
| `APP_VERSION` | `1.0.0` | 版本号 |
| `DEBUG` | `true` | SQL echo + 详细日志 |

### 服务器

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `SERVER_HOST` | `0.0.0.0` | 监听地址 |
| `SERVER_PORT` | `8102` | 监听端口（**需与 nginx `proxy_pass` 一致**） |

### 数据库

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `DATABASE_URL` | `sqlite:///./am_manager.db` | 文件路径在 `backend/` 目录。换外部库：`postgresql://user:pass@host:5432/db` |

### JWT 认证

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `SECRET_KEY` | `change-me-in-production-...` | ⚠️ **生产必换**。生成：`python3 -c "import secrets; print(secrets.token_hex(32))"` |
| `ALGORITHM` | `HS256` | 签名算法 |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Token 有效期（分钟），默认 24h |

### CORS 跨域

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `CORS_ORIGINS` | 4 个域名，逗号分隔 | 允许的前端来源 |

默认值：
```
http://localhost:5173,http://localhost:3000,https://am-manager.kazelab.top,https://am-manager.hms.lan
```

### 预置数据源

| 变量 | 格式 | 说明 |
|------|------|------|
| `DATASOURCES` | JSON 数组 | 启动时自动同步到 DB，配置即真相 |

默认值（2 个）：
```json
[
  {"name":"alertmanager","source_type":"alertmanager","description":"AlertManager",
   "config":{"url":"http://192.168.31.241:9093"},"is_enabled":true},
  {"name":"prometheus","source_type":"prometheus","description":"Prometheus",
   "config":{"url":"http://192.168.31.71:9090"},"is_enabled":true}
]
```

| 字段 | 必须 | 说明 |
|------|------|------|
| `name` | ✅ | 唯一标识 |
| `source_type` | ✅ | 类型（任意字符串，如 `prometheus` / `alertmanager` / `webhook`） |
| `description` | ❌ | 描述 |
| `config` | ❌ | 连接参数（JSON 对象，至少含 `url`） |
| `is_enabled` | ❌ | 是否启用，默认 `true` |

> **同步逻辑**：`name` 不存在 → 创建 / 存在且 `provisioned=True` → 更新覆盖 / 手动添加的 (`provisioned=False`) → 跳过不覆盖 / 配置中移除 → 自动删除。

### 系统设置

| 变量 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `ALERT_RETENTION_DAYS` | int | `90` | 告警保留天数 |
| `AUTO_REFRESH_INTERVAL` | int | `30` | 前端自动刷新间隔（秒） |
| `MAX_ALERTS_PER_PAGE` | int | `500` | 单页最大告警数 |
| `ENABLE_WEBHOOK` | bool | `true` | 启用 Webhook 通知 |
| `WEBHOOK_URL` | str | `""` | 全局 Webhook 地址 |
| `SMTP_HOST` | str | `""` | SMTP 服务器 |
| `SMTP_PORT` | int | `587` | SMTP 端口 |
| `SMTP_USER` | str | `""` | SMTP 用户名 |
| `SMTP_PASSWORD` | str | `""` | SMTP 密码 |
| `SMTP_FROM` | str | `""` | 发件人地址 |
| `AGENT_API_KEY` | str | `""` | 🤖 AI Agent 接入 Key |
| `AGENT_ENDPOINT` | str | `""` | 🤖 AI Agent 回调 URL |
| `DATA_RETENTION_DAYS` | int | `365` | 数据保留天数 |
| `NOTIFICATION_CHANNELS` | str | `""` | 通知渠道，逗号分隔 |

> 所有系统设置可在前端「设置」页面实时修改。修改后持久化到 `backend/settings_store.json`，重启不丢。

### 种子用户

| 变量 | 格式 | 说明 |
|------|------|------|
| `SEED_USERS` | JSON 数组 | 仅首次启动时创建，已存在则跳过 |

默认值（3 个账户）：
```json
[
  {"username":"admin",    "password":"admin123",    "role":"admin",    "display_name":"系统管理员", "email":"admin@am-manager.local"},
  {"username":"operator", "password":"operator123", "role":"operator", "display_name":"运维操作员", "email":"operator@am-manager.local"},
  {"username":"viewer",   "password":"viewer123",   "role":"viewer",   "display_name":"只读用户",   "email":"viewer@am-manager.local"}
]
```

### 前端配置（VITE_ 前缀 — 浏览器端 `import.meta.env` 可读）

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `VITE_API_TARGET` | `http://localhost:8102` | Vite 开发代理目标（**需与 `SERVER_PORT` 一致**） |
| `VITE_ALLOWED_HOSTS` | `am-manager.hms.lan,am-manager.kazelab.top` | Vite `--host` 模式下允许的外部域名 |
| `VITE_API_TIMEOUT` | `30000` | Axios 请求超时（毫秒） |
| `VITE_AM_URL` | `https://am.kazelab.top` | AlertManager 外部地址。配置后告警列表出现「在 AlertManager 中查看」直链按钮；留空则隐藏按钮 |

---

## 配置优先级

```
.env  ← 首次启动 / 想重置时删 settings_store.json
  ↓
settings_store.json  ← 运行期通过 UI 修改后自动生成
  ↓
API 返回最终值
```

| 场景 | 行为 |
|------|------|
| 首次启动 | `.env` 默认值 → 内存 |
| 前端「设置」页修改 | 写 `settings_store.json`，立即生效 |
| 再次启动 | `settings_store.json` 覆盖 `.env`（持久化优先） |
| 重置 | `rm backend/settings_store.json` → 重启 → 回到 `.env` 默认值 |

---

## 启动

```bash
# 后端（项目根目录执行，自动从 .env 读 SERVER_PORT）
./start-backend.sh

# 前端（同上）
./start-frontend.sh
```

### 脚本内部做了什么

**`start-backend.sh`**：
```bash
cd "$(dirname "$0")"                              # → 项目根目录
PORT=$(grep -oP '^SERVER_PORT=\K.*' .env)         # 从 .env 读端口
PYTHONPATH="$PWD/backend" \                       # Python 能找到 app 模块
  python -m uvicorn app.main:app \
    --host 0.0.0.0 --port "$PORT" --reload
```

**`start-frontend.sh`**：
```bash
cd "$(dirname "$0")"                              # → 项目根目录
npm run dev --prefix frontend                      # Vite 从 ../.env 读 VITE_ 变量
```

---

## 相关文件

| 文件 | 作用 | Git |
|------|------|-----|
| `.env` | ★ **唯一配置入口** | ❌ 不提交 |
| `.env.example` | 配置模板（不含密钥） | ✅ |
| `backend/settings_store.json` | 运行期持久化覆盖值 | ❌ 不提交 |
| `backend/app/core/config.py` | Pydantic Settings，解析 `.env` 全部字段 | ✅ |
| `backend/app/api/settings.py` | 系统设置 API + JSON 读/写 | ✅ |
| `backend/app/main.py` | 种子用户 + 数据源同步 | ✅ |
| `frontend/vite.config.ts` | `envDir: '..'` 从项目根加载 `.env` | ✅ |
| `frontend/src/api/client.ts` | `import.meta.env.VITE_API_TIMEOUT` | ✅ |
| `frontend/src/components/alert-actions/AlertMenu.tsx` | `import.meta.env.VITE_AM_URL` | ✅ |

---

## 默认账户

| 用户名 | 密码 | 角色 | 权限 |
|--------|------|------|------|
| `admin` | `admin123` | 管理员 | 全部 |
| `operator` | `operator123` | 操作员 | 告警操作 |
| `viewer` | `viewer123` | 观察者 | 只读 |

> 在 `.env` 的 `SEED_USERS` 中自定义。已存在的用户不会被覆盖。

---

## API 一览

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/auth/login` | POST | 登录，返回 JWT |
| `/api/auth/me` | GET | 当前用户信息 |
| `/api/alerts/query` | POST | 查询告警（分页/排序/过滤） |
| `/api/alerts/{id}` | GET | 告警详情 |
| `/api/alerts/ingest` | POST | 接收外部告警 |
| `/api/alerts/status` | PUT | 更新告警状态 |
| `/api/alerts/dismiss` | POST | 关闭告警 |
| `/api/alerts/batch-dismiss` | POST | 批量关闭 |
| `/api/alerts/note` | POST | 添加备注 |
| `/api/alerts/facets/list` | GET | Facet 过滤面板 |
| `/api/alerts/stats/overview` | GET | 告警统计 |
| `/api/alerts/workflows/run` | POST | 执行工作流 |
| `/api/datasources` | CRUD | 数据源管理 |
| `/api/datasources/{id}/test` | POST | 测试数据源连接 |
| `/api/users` | CRUD | 用户管理 |
| `/api/users/roles` | GET/POST | 角色管理 |
| `/api/users/permissions` | GET | 权限列表 |
| `/api/settings` | GET/PUT | 系统配置 |
| `/api/settings/health` | GET | 健康检查 |
| `/api/settings/workflows` | GET/POST | 工作流管理 |

---

> 最后更新：2026-06-16 · 版本 1.0.0 · 配置入口：**`.env`**
