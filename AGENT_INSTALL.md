# AM Manager — 安装部署指南 (Agent 版)

> 面向 AI Agent 的结构化安装指令。每步含验证检查点，可直接执行。

---

## 快速路径 (推荐)

若环境可交互，直接用交互式部署脚本：

```bash
bash deploy.sh
```

Agent 需按顺序回答部署向导的提问。非交互模式下，可准备 `answers.txt` 管道输入：

```bash
# answers.txt 示例 (每行一个答案，与 deploy.sh 提问顺序对应)
# 8000
# http://myhost:5173
# sqlite:///./am_manager.db
# my-am|alertmanager|http://10.0.0.1:9093
# (空行结束数据源)
# admin
# mypassword
# 管理员
# y
# y
# n ... (SMTP/Webhook/Agent/skip)
# (空)
# 1 (启动方式: 后台)
```

---

## META

```yaml
project: AM Manager
type: web-app (SPA + REST API)
architecture:
  backend: FastAPI + SQLAlchemy + SQLite
  frontend: React 19 + Vite + Ant Design 5
python_version: ">=3.10"
node_version: ">=18"
config_file: .env
db_type: sqlite (file: backend/am_manager.db)
package_manager: pip + npm
default_ports:
  backend: 8000
  frontend: 5173
```

---

## STEP 1: Clone & Enter

```bash
cd /opt  # 或任意目标目录
git clone <repo-url> am-manager
cd am-manager
```

**验证**:
```bash
test -f .env.example && echo "OK" || echo "FAIL: missing .env.example"
test -f backend/requirements.txt && echo "OK" || echo "FAIL: missing requirements.txt"
test -f frontend/package.json && echo "OK" || echo "FAIL: missing package.json"
```

---

## STEP 2: Prerequisites Check

```bash
# Python
python3 --version 2>&1 | grep -oP '\d+\.\d+' | awk '{if ($1 >= 3.10) print "OK"; else print "FAIL"}'

# pip
python3 -m pip --version && echo "OK" || echo "FAIL"

# Node
node --version 2>&1 | grep -oP '\d+' | head -1 | awk '{if ($1 >= 18) print "OK"; else print "FAIL"}'

# npm
npm --version && echo "OK" || echo "FAIL"
```

**若缺少任一依赖**: 安装后重试。Node 不可用时可用 `--skip-npm` 模式（需已有 pre-built dist/）。

---

## STEP 3: Python Virtual Environment

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip -q
```

**验证**:
```bash
which python | grep '.venv' && echo "OK" || echo "FAIL: venv not activated"
```

---

## STEP 4: Install Python Dependencies

```bash
# 首选冻结版本
pip install -r backend/requirements-freeze.txt

# 备选浮动版本
# pip install -r backend/requirements.txt
```

**验证**:
```bash
python -c "import fastapi; import uvicorn; import sqlalchemy; import pydantic; print('OK')"
```

---

## STEP 5: Configure .env

```bash
cp .env.example .env

# 生成 SECRET_KEY
python3 -c "import secrets; print(secrets.token_hex(32))"
# → 将输出写入 .env 的 SECRET_KEY= 行

# 修改关键配置项:
# - SERVER_PORT: 后端端口（默认 8000）
# - CORS_ORIGINS: 逗号分隔的允许域名
# - DATASOURCES: JSON数组，格式 [{"name":"...","source_type":"...","config":{"url":"..."},"is_enabled":true}]
# - SEED_USERS: JSON数组，默认账户定义
# - VITE_API_TARGET: 需与 SERVER_PORT 一致
# - VITE_ALLOWED_HOSTS: 逗号分隔的允许域名
```

**验证**:
```bash
grep -q 'SECRET_KEY=change-me' .env && echo "WARN: SECRET_KEY not changed" || echo "OK: SECRET_KEY set"
grep -q 'SERVER_PORT=' .env && echo "OK" || echo "FAIL"
```

---

## STEP 6: Frontend Setup

```bash
cd frontend
npm install --legacy-peer-deps
npm run build   # → dist/
cd ..
```

**验证**:
```bash
test -f frontend/dist/index.html && echo "OK" || echo "FAIL: build failed"
test -f frontend/dist/assets/*.js && echo "OK: JS bundle exists" || echo "WARN"
test -f frontend/dist/assets/*.css && echo "OK: CSS bundle exists" || echo "WARN"
```

---

## STEP 7: Start Services

### Option A: 一键启动（生产模式）

```bash
bash start.sh
```

### Option B: 手动分别启动

```bash
# 后端
PYTHONPATH="$PWD/backend" \
  nohup python -m uvicorn app.main:app \
    --host 0.0.0.0 --port 8000 \
    > logs/backend.log 2>&1 &
echo $! > .pids/backend.pid

# 前端
cd frontend
nohup npx vite preview --port 5173 --host 0.0.0.0 \
  > ../logs/frontend.log 2>&1 &
echo $! > ../.pids/frontend.pid
cd ..
```

**验证**:
```bash
sleep 2
# 检查后端
curl -s http://localhost:8000/api/settings/health | python3 -m json.tool
# 期望: {"status":"healthy",...}

# 检查前端
curl -s -o /dev/null -w "%{http_code}" http://localhost:5173
# 期望: 200
```

---

## STEP 8: Verify Login

```bash
# 获取 token
curl -s -X POST http://localhost:8000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"admin123"}' | python3 -m json.tool

# 期望: {"access_token":"eyJ...","token_type":"bearer"}
```

---

## SYSTEMD SETUP (Production Daemon)

```bash
sudo tee /etc/systemd/system/am-manager.service << 'UNIT'
[Unit]
Description=AM Manager Backend
After=network.target

[Service]
Type=simple
User=APP_USER
WorkingDirectory=APP_DIR
Environment="PYTHONPATH=APP_DIR/backend"
ExecStart=APP_DIR/.venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT

# 替换占位符
sudo sed -i "s|APP_USER|$(whoami)|g" /etc/systemd/system/am-manager.service
sudo sed -i "s|APP_DIR|$(pwd)|g" /etc/systemd/system/am-manager.service

sudo systemctl daemon-reload
sudo systemctl enable --now am-manager
```

**验证**:
```bash
systemctl is-active am-manager && echo "OK" || echo "FAIL"
curl -s http://localhost:8000/api/settings/health
```

---

## STOP SERVICES

```bash
bash stop.sh
# 或手动
pkill -f "uvicorn app.main:app"
pkill -f "vite preview"
```

---

## TROUBLESHOOTING (Agent 自诊断)

```bash
# 问题: ModuleNotFoundError: No module named 'app'
# 解决:
export PYTHONPATH="$PWD/backend"

# 问题: Address already in use
# 查找占用进程:
lsof -i :8000
# 换端口: 编辑 .env SERVER_PORT=8001

# 问题: CORS error in browser
# 解决: 确保 .env 的 CORS_ORIGINS 包含前端访问地址

# 问题: frontend blank page
# 解决:
cd frontend && npm run build && cd ..
ls -la frontend/dist/index.html

# 问题: Database locked
# 解决:
rm backend/am_manager.db   # 删除后重启自动重建

# 完整重置:
bash stop.sh
rm -f backend/am_manager.db backend/settings_store.json
rm -rf .pids/*
bash start.sh
```

---

## FILE INDEX (Agent 操作清单)

```
am-manager/
├── .env                         [创建: cp .env.example .env, 然后编辑]
├── .env.example                 [已有, 只读参考]
├── .venv/                       [创建: python3 -m venv .venv]
├── logs/                        [创建: mkdir -p logs]
├── .pids/                       [创建: mkdir -p .pids]
├── backend/
│   ├── requirements.txt         [已有, 浮动依赖]
│   ├── requirements-freeze.txt  [已有, 冻结依赖]
│   └── am_manager.db            [运行时生成, 可删]
├── frontend/
│   ├── node_modules/            [创建: npm install]
│   ├── dist/                    [创建: npm run build, 或已有 pre-built]
│   └── package-lock.json        [已有]
├── install.sh                   [已有, 一键安装]
├── start.sh                     [已有, 启动]
├── stop.sh                      [已有, 停止]
├── start-backend.sh             [已有, 仅启动后端]
└── start-frontend.sh            [已有, 仅启动前端]
```

---

## CONFIG TEMPLATE (最小可用 .env)

```ini
APP_NAME=AM Manager
APP_VERSION=1.0.0
DEBUG=false
SERVER_HOST=0.0.0.0
SERVER_PORT=8000
DATABASE_URL=sqlite:///./am_manager.db
SECRET_KEY=<AUTO_GENERATED_64_HEX_CHARS>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440
CORS_ORIGINS=http://localhost:5173
DATASOURCES=[{"name":"alertmanager","source_type":"alertmanager","description":"AlertManager","config":{"url":"http://YOUR_AM_HOST:9093"},"is_enabled":true}]
ALERT_RETENTION_DAYS=90
AUTO_REFRESH_INTERVAL=30
MAX_ALERTS_PER_PAGE=500
ENABLE_WEBHOOK=true
WEBHOOK_URL=
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
AGENT_API_KEY=
AGENT_ENDPOINT=
DATA_RETENTION_DAYS=365
NOTIFICATION_CHANNELS=
SEED_USERS=[{"username":"admin","password":"admin123","role":"admin","display_name":"管理员","email":"admin@example.com"},{"username":"operator","password":"operator123","role":"operator","display_name":"操作员","email":"operator@example.com"},{"username":"viewer","password":"viewer123","role":"viewer","display_name":"观察者","email":"viewer@example.com"}]
VITE_API_TARGET=http://localhost:8000
VITE_ALLOWED_HOSTS=
VITE_API_TIMEOUT=30000
VITE_AM_URL=
```
