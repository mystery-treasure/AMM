# AM Manager - AIOPS 告警管理平台

基于 Keep ALERT/Feed 页面设计的个人告警管理系统。

## 技术栈

- **前端**: React 19 + TypeScript + Ant Design 5 + React Router 6 + TanStack Query
- **后端**: FastAPI + SQLAlchemy + Pydantic + JWT Auth

## 功能特性

### 🔔 告警 Feed（核心页面）
- **告警表格**: 服务端分页、排序、多列展示
- **Facet 过滤器面板**: Severity/Status/Source/Environment/Service 等维度过滤
- **搜索框**: 支持搜索告警名称、消息、来源等
- **日期范围选择器**: 按时间区间过滤告警
- **告警操作**: 确认、解决、关闭(静默)、添加备注
- **批量操作**: 多选告警，批量关闭
- **告警详情**: 抽屉式详情面板，含备注历史
- **实时统计**: 顶部显示告警总数、触发中、严重、24h内等统计

### 📊 数据源管理
- 支持多种数据源类型：Prometheus, Elasticsearch, Webhook, PostgreSQL, Redis 等
- 数据源增删改查
- 连接测试功能

### 🔐 权限管理
- 用户管理（增删改查）
- 三种内置角色：管理员、操作员、观察者
- 角色和权限管理

### ⚙️ 系统配置
- 告警保留天数
- 自动刷新间隔
- Webhook 设置
- SMTP 通知设置
- **Agent 接入配置** - 为未来的 AI Agent 调度做准备

### 🤖 Agent 预留接口
系统配置中已预留 Agent API Key 和 Endpoint 配置，未来可通过 key 接入 AI Agent 进行：
- 智能告警分析
- 自动关联和去重
- 智能调度和工单派发
- 告警根因分析

## 快速启动

### 现场部署 (公司环境，推荐)
```bash
git clone <repo-url> am-manager
cd am-manager
bash deploy.sh          # 交互式配置 → 安装 → 构建 → 启动
```

### 快速体验 (开发环境)
```bash
git clone <repo-url> am-manager
cd am-manager
bash install.sh --prod  # 非交互式，使用默认配置
bash start.sh           # 后台启动
```

访问前端: http://localhost:5173  
API 文档: http://localhost:8000/docs

### 手动启动 (开发模式)

**后端**:
```bash
bash start-backend.sh
# 或: cd backend && pip install -r requirements.txt
#     python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
API 文档: http://localhost:8000/docs

**前端**:
```bash
bash start-frontend.sh
# 或: cd frontend && npm install && npm run dev
```
前端: http://localhost:5173

### 默认账户
| 用户名 | 密码 | 角色 |
|--------|------|------|
| admin | admin123 | 管理员 |
| operator | operator123 | 操作员 |
| viewer | viewer123 | 观察者 |

> 📖 详细安装指南: [INSTALL.md](./INSTALL.md) (人类) / [AGENT_INSTALL.md](./AGENT_INSTALL.md) (Agent)  
> ⚙️ 配置说明: [CONFIG.md](./CONFIG.md)

## API 端点

### 认证
- `POST /api/auth/login` - 登录
- `GET /api/auth/me` - 当前用户

### 告警
- `POST /api/alerts/query` - 查询告警列表
- `GET /api/alerts/{id}` - 获取单个告警
- `POST /api/alerts/ingest` - 接收外部告警
- `PUT /api/alerts/status` - 更新状态
- `POST /api/alerts/dismiss` - 关闭告警
- `POST /api/alerts/batch-dismiss` - 批量关闭
- `POST /api/alerts/note` - 添加备注
- `GET /api/alerts/facets/list` - 获取过滤面板
- `GET /api/alerts/stats/overview` - 获取统计

### 数据源
- `GET/POST /api/datasources` - 列表/创建
- `GET/PUT/DELETE /api/datasources/{id}` - 详情/更新/删除
- `POST /api/datasources/{id}/test` - 连接测试

### 用户
- `GET/POST /api/users` - 列表/创建
- `GET/PUT/DELETE /api/users/{id}` - 详情/更新/删除
- `GET/POST /api/users/roles` - 角色管理
- `GET /api/users/permissions` - 权限列表

### 配置
- `GET/PUT /api/settings` - 系统配置
- `GET /api/settings/health` - 健康检查

## 项目结构

```
am-manager/
├── install.sh              # 一键安装脚本
├── start.sh                # 启动全部服务 (生产)
├── stop.sh                 # 停止全部服务
├── status.sh               # 服务状态检查
├── start-backend.sh        # 仅启动后端 (开发)
├── start-frontend.sh       # 仅启动前端 (开发)
├── INSTALL.md              # 安装指南 (人类)
├── AGENT_INSTALL.md         # 安装指南 (Agent)
├── CONFIG.md               # 配置说明
├── .env.example            # 配置模板
├── backend/
│   ├── app/
│   │   ├── api/            # API 路由
│   │   │   ├── alerts.py
│   │   │   ├── auth.py
│   │   │   ├── datasources.py
│   │   │   ├── settings.py
│   │   │   └── users.py
│   │   ├── core/           # 核心配置
│   │   │   ├── auth.py
│   │   │   ├── config.py
│   │   │   └── database.py
│   │   ├── models/         # 数据模型
│   │   │   ├── alert.py
│   │   │   ├── datasource.py
│   │   │   └── user.py
│   │   ├── schemas/        # Pydantic Schema
│   │   ├── services/       # 业务服务
│   │   └── main.py         # FastAPI 入口
│   ├── requirements.txt        # Python 依赖 (浮动版本)
│   └── requirements-freeze.txt # Python 依赖 (冻结版本, 可重现)
├── frontend/
│   ├── src/                # React 源码
│   ├── dist/               # 预编译静态文件 (可直用)
│   ├── package.json        # Node 依赖
│   └── vite.config.ts      # Vite 配置
└── README.md
```
