# AM Manager — 安装部署指南 (人类版)

> 一份文档搞定全部部署。从零到跑起来，5 分钟。

---

## 概述

AM Manager 是一个 AIOPS 告警管理平台，前后端分离架构：

| 组件 | 技术栈 | 端口 | 说明 |
|------|--------|------|------|
| 后端 API | FastAPI + SQLAlchemy + SQLite | `8000` (默认) | REST API + 数据持久化 |
| 前端 UI | React 19 + Ant Design 5 + Vite | `5173` | SPA 单页应用 |

**唯一配置入口：`.env` 文件（54 行，全部有默认值）**

---

## 前置条件

| 依赖 | 最低版本 | 检查命令 |
|------|----------|----------|
| Python | 3.10+ | `python3 --version` |
| pip | 24+ | `pip --version` |
| Node.js | 18+ | `node --version` |
| npm | 9+ | `npm --version` |
| git | 任意 | `git --version` |

> 如果公司机器没有 Node.js：可以先在有 Node 的机器上 `npm run build`，把 `frontend/dist/` 目录一起拷过去，然后使用 `--skip-npm` 安装。

---

## 快速开始

### 方式 A：交互式部署向导（推荐 · 公司环境）

适合首次在公司服务器部署，脚本会逐步询问配置，自动生成 `.env`：

```bash
git clone <repo-url> am-manager
cd am-manager
bash deploy.sh
```

部署向导会依次询问：

| 步骤 | 内容 | 说明 |
|------|------|------|
| 1 | 环境检测 | Python/Node/pip 版本 |
| 2 | 服务器配置 | 端口、CORS 域名、数据库 |
| 3 | 数据源配置 | AlertManager/Prometheus 地址 (一行 `name\|type\|url`) |
| 4 | 默认账户 | 管理员用户名/密码 |
| 5 | 通知配置 | SMTP/Webhook/Agent (可选跳过) |
| 6 | 安装依赖 | venv + pip + 写 .env + npm build |
| 7 | 启动选择 | 后台/前台/systemd/手动 |

全程 ~10 分钟，无需手动编辑配置文件。

### 方式 B：一键脚本（本地开发/快速体验）

适合已有 `.env.example` 默认值的场景：

```bash
git clone <repo-url> am-manager
cd am-manager
bash install.sh --prod     # 自动安装，使用默认配置
bash start.sh              # 后台启动
```

---

## 手动安装（分步操作）

适合需要精细控制的场景。

### 第一步：克隆 & 进入目录

```bash
git clone <repo-url> am-manager
cd am-manager
```

### 第二步：创建 Python 虚拟环境

```bash
python3 -m venv .venv
source .venv/bin/activate   # Linux/Mac
# .venv\Scripts\activate    # Windows
```

### 第三步：安装 Python 依赖

```bash
# 推荐：冻结版本（可重现）
pip install -r backend/requirements-freeze.txt

# 或者：浮动版本
pip install -r backend/requirements.txt
```

### 第四步：配置 .env

```bash
cp .env.example .env

# 生成一个随机 SECRET_KEY（重要！）
python3 -c "import secrets; print(secrets.token_hex(32))"
# 把输出粘贴到 .env 的 SECRET_KEY= 后面
```

需要修改的配置项（其他保持默认即可）：

| 配置项 | 说明 | 默认值 |
|--------|------|--------|
| `SECRET_KEY` | JWT 签名密钥，**生产必换** | `change-me-...` |
| `SERVER_PORT` | 后端监听端口 | `8000` |
| `CORS_ORIGINS` | 允许的前端来源，逗号分隔 | `http://localhost:5173,...` |
| `DATASOURCES` | 预置数据源(JSON数组) | AlertManager + Prometheus |
| `SEED_USERS` | 默认账户(JSON数组) | admin/operator/viewer |

### 第五步：安装前端依赖 & 构建

```bash
cd frontend
npm install --legacy-peer-deps
npm run build        # 编译到 dist/
cd ..
```

### 第六步：启动

```bash
# 生产模式（后台运行）
bash start.sh

# 或者开发模式（前台，两个终端）
# 终端1:
bash start-backend.sh
# 终端2:
bash start-frontend.sh
```

---

## 生产部署建议

### 使用 Systemd 守护进程

创建 `/etc/systemd/system/am-manager.service`：

```ini
[Unit]
Description=AM Manager Backend
After=network.target

[Service]
Type=simple
User=your-user
WorkingDirectory=/opt/am-manager
Environment="PYTHONPATH=/opt/am-manager/backend"
ExecStart=/opt/am-manager/.venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now am-manager
```

### 使用 Nginx 反向代理（推荐）

```nginx
server {
    listen 443 ssl;
    server_name am-manager.your-company.com;

    # 前端静态文件
    location / {
        root /opt/am-manager/frontend/dist;
        try_files $uri /index.html;
    }

    # 后端 API 代理
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

### 防火墙

```bash
# 仅开放 nginx 端口（如果需要外部访问）
sudo firewall-cmd --add-service=https --permanent
sudo firewall-cmd --reload

# 或者仅本机访问（更安全）
# 不需要开放任何端口，使用 ssh tunnel:
# ssh -L 8000:localhost:8000 user@company-server
```

---

## 目录结构

```
am-manager/
├── .env                    # ★ 唯一配置文件
├── .env.example            # 配置模板
├── install.sh              # 一键安装脚本
├── start.sh                # 启动（后台）
├── stop.sh                 # 停止
├── start-backend.sh        # 仅启动后端（开发用）
├── start-frontend.sh       # 仅启动前端（开发用）
├── backend/
│   ├── app/                # FastAPI 应用
│   │   ├── api/            # API 路由
│   │   ├── core/           # 配置/数据库/JWT
│   │   ├── models/         # SQLAlchemy 模型
│   │   ├── schemas/        # Pydantic Schema
│   │   └── main.py         # 应用入口
│   ├── requirements.txt        # Python 依赖（浮动）
│   ├── requirements-freeze.txt # Python 依赖（冻结）
│   └── am_manager.db          # SQLite 数据库（运行时生成）
├── frontend/
│   ├── src/                # React 源码
│   ├── dist/               # 构建产物（npm run build）
│   ├── package.json        # Node 依赖
│   └── vite.config.ts      # Vite 配置
├── logs/                   # 运行日志（运行时生成）
├── .pids/                  # 进程 PID（运行时生成）
└── .venv/                  # Python 虚拟环境（install.sh 创建）
```

---

## 常见问题

### Q: 端口被占用？
```bash
# 查谁在用
lsof -i :8000
# 换端口：编辑 .env 的 SERVER_PORT
```

### Q: 前端页面空白？
1. 确认 `npm run build` 执行成功
2. 检查 `frontend/dist/index.html` 是否存在
3. F12 看浏览器控制台是否有 CORS 错误

### Q: 后端启动报 `ModuleNotFoundError: No module named 'app'`？
```bash
export PYTHONPATH="$PWD/backend"
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### Q: 数据库在哪？
SQLite 文件在 `backend/am_manager.db`。删除它即可重置所有数据。

### Q: 默认密码是什么？
| 用户 | 密码 | 角色 |
|------|------|------|
| `admin` | `admin123` | 管理员 |
| `operator` | `operator123` | 操作员 |
| `viewer` | `viewer123` | 观察者 |

### Q: 如何切换数据库到 PostgreSQL？
编辑 `.env`：
```
DATABASE_URL=postgresql://user:password@host:5432/am_manager
```

---

> 📖 详细配置说明见 [CONFIG.md](./CONFIG.md)  
> 🤖 Agent 安装见 [AGENT_INSTALL.md](./AGENT_INSTALL.md)
