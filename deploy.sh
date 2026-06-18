#!/bin/bash
# ============================================================
#  AM Manager - 现场交互式部署脚本
#  用法: bash deploy.sh
#  交互式提问 → 自动写 .env → 安装依赖 → 构建前端 → 启动
#  适用于: 公司内网环境首次部署
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# ---------- 颜色 ----------
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m' # No Color

banner() {
  echo ""
  echo -e "${CYAN}╔══════════════════════════════════════════════════╗${NC}"
  echo -e "${CYAN}║${NC}     ${BOLD}AM Manager — 现场部署向导${NC}                         ${CYAN}║${NC}"
  echo -e "${CYAN}╚══════════════════════════════════════════════════╝${NC}"
  echo ""
}

step()  { echo -e "\n${BLUE}[$1]${NC} ${BOLD}$2${NC}"; }
ok()    { echo -e "  ${GREEN}✓${NC} $1"; }
warn()  { echo -e "  ${YELLOW}⚠${NC} $1"; }
fail()  { echo -e "  ${RED}✗${NC} $1"; exit 1; }
info()  { echo -e "    $1"; }

# ---------- 读取用户输入 (带默认值) ----------
ask() {
  local prompt="$1"
  local default="$2"
  local var_name="$3"
  if [ -n "$default" ]; then
    read -r -p "  ${prompt} [${default}]: " input
    input="${input:-$default}"
  else
    read -r -p "  ${prompt}: " input
  fi
  eval "$var_name=\"$input\""
}

ask_yn() {
  local prompt="$1"
  local default="$2"
  local var_name="$3"
  if [ "$default" = "y" ]; then
    read -r -p "  ${prompt} [Y/n]: " input
    input="${input:-y}"
  else
    read -r -p "  ${prompt} [y/N]: " input
    input="${input:-n}"
  fi
  if [[ "$input" =~ ^[Yy] ]]; then
    eval "$var_name=true"
  else
    eval "$var_name=false"
  fi
}

# ============================================================
banner

# ============================================================
step "1/7" "环境检测"
# ============================================================

# Python
PYTHON=""
for p in python3 python; do
  if command -v "$p" &>/dev/null; then
    PYTHON="$p"
    break
  fi
done
if [ -z "$PYTHON" ]; then
  fail "未找到 Python3，请安装 Python 3.10+ 后重试"
fi
PY_VER=$($PYTHON --version 2>&1 | grep -oP '\d+\.\d+')
ok "Python $PY_VER  ($(command -v $PYTHON))"

# pip
if ! $PYTHON -m pip --version &>/dev/null; then
  fail "pip 不可用，请安装 python3-pip"
fi
ok "pip 可用"

# Node
SKIP_NPM=false
if command -v node &>/dev/null; then
  NODE_VER=$(node --version)
  ok "Node $NODE_VER  ($(command -v node))"
else
  warn "未找到 Node.js"
  if [ -d "frontend/dist" ]; then
    ask_yn "  检测到预编译前端，跳过 Node 安装？" "y" SKIP_NPM_CHOICE
    SKIP_NPM=$SKIP_NPM_CHOICE
  else
    fail "未找到 Node.js 且无预编译前端。请安装 Node 18+ 或将预编译的 dist/ 放入 frontend/"
  fi
fi

# curl
if command -v curl &>/dev/null; then
  ok "curl 可用"
else
  warn "curl 不可用 (不影响安装，但无法健康检查)"
fi
HAS_CURL=$(command -v curl &>/dev/null && echo true || echo false)

echo ""

# ============================================================
step "2/7" "服务器配置"
# ============================================================

echo -e "  ${CYAN}── 基础配置 ──${NC}"
ask "后端监听端口" "8000"              SERVER_PORT

echo ""
echo -e "  ${CYAN}── 域名与 CORS ──${NC}"
echo "  前端将通过这些地址访问后端 API，逗号分隔 (如: http://myhost:5173,https://am.example.com)"
ask "允许的前端来源 (CORS)" "http://localhost:5173" CORS_ORIGINS

echo ""
echo -e "  ${CYAN}── 数据库 ──${NC}"
echo "  默认 SQLite (文件存储), 也可用 PostgreSQL"
ask "数据库连接串" "sqlite:///./am_manager.db" DATABASE_URL

echo ""

# ============================================================
step "3/7" "数据源配置"
# ============================================================

echo "  告警从哪来? 至少配一个 AlertManager 地址。"
echo "  格式: name|type|url   (一行一个，空行结束)"
echo "  示例: my-am|alertmanager|http://10.0.0.1:9093"
echo ""

DATASOURCES_JSON="["
FIRST=true
while true; do
  read -r -p "  数据源 (name|type|url, 空行结束): " ds_line
  if [ -z "$ds_line" ]; then
    break
  fi
  IFS='|' read -r ds_name ds_type ds_url <<< "$ds_line"
  if [ -z "$ds_name" ] || [ -z "$ds_url" ]; then
    warn "格式错误，跳过: $ds_line"
    continue
  fi
  ds_type="${ds_type:-alertmanager}"
  if [ "$FIRST" = false ]; then
    DATASOURCES_JSON+=","
  fi
  DATASOURCES_JSON+="{\"name\":\"$ds_name\",\"source_type\":\"$ds_type\",\"description\":\"$ds_name\",\"config\":{\"url\":\"$ds_url\"},\"is_enabled\":true}"
  ok "已添加: $ds_name → $ds_url"
  FIRST=false
done

if [ "$FIRST" = true ]; then
  warn "未添加任何数据源，使用默认示例"
  DATASOURCES_JSON='[{"name":"alertmanager","source_type":"alertmanager","description":"AlertManager","config":{"url":"http://127.0.0.1:9093"},"is_enabled":true}]'
fi
DATASOURCES_JSON+="]"

echo ""

# ============================================================
step "4/7" "默认账户"
# ============================================================

echo "  设置管理员账户。其他账户可在前端「权限管理」中添加。"
ask "管理员用户名" "admin"     ADMIN_USER
ask "管理员密码"   "admin123"  ADMIN_PASS
ask "管理员显示名" "系统管理员" ADMIN_DISPLAY

SEED_USERS="[{\"username\":\"$ADMIN_USER\",\"password\":\"$ADMIN_PASS\",\"role\":\"admin\",\"display_name\":\"$ADMIN_DISPLAY\",\"email\":\"$ADMIN_USER@am-manager.local\"}]"

echo ""
ask_yn "是否添加操作员账户 (operator/operator123)？" "y" ADD_OPERATOR
if $ADD_OPERATOR; then
  SEED_USERS="${SEED_USERS},{\"username\":\"operator\",\"password\":\"operator123\",\"role\":\"operator\",\"display_name\":\"运维操作员\",\"email\":\"operator@am-manager.local\"}"
fi

ask_yn "是否添加只读账户 (viewer/viewer123)？" "y" ADD_VIEWER
if $ADD_VIEWER; then
  SEED_USERS="${SEED_USERS},{\"username\":\"viewer\",\"password\":\"viewer123\",\"role\":\"viewer\",\"display_name\":\"只读用户\",\"email\":\"viewer@am-manager.local\"}"
fi

echo ""

# ============================================================
step "5/7" "通知与 Agent (可选，可跳过)"
# ============================================================

ask_yn "配置 SMTP 邮件通知？" "n" CONFIG_SMTP
if $CONFIG_SMTP; then
  ask "  SMTP 服务器"   "" SMTP_HOST
  ask "  SMTP 端口"     "587" SMTP_PORT
  ask "  SMTP 用户名"   "" SMTP_USER
  ask "  SMTP 密码"     "" SMTP_PASSWORD
  ask "  发件人地址"    "" SMTP_FROM
else
  SMTP_HOST=""
  SMTP_PORT="587"
  SMTP_USER=""
  SMTP_PASSWORD=""
  SMTP_FROM=""
fi

echo ""
ask_yn "配置 Webhook 通知？" "n" CONFIG_WEBHOOK
if $CONFIG_WEBHOOK; then
  ask "  Webhook URL" "" WEBHOOK_URL
else
  WEBHOOK_URL=""
fi

echo ""
ask_yn "配置 AI Agent 接入？" "n" CONFIG_AGENT
if $CONFIG_AGENT; then
  ask "  Agent API Key"  "" AGENT_KEY
  ask "  Agent Endpoint" "" AGENT_ENDPOINT
else
  AGENT_KEY=""
  AGENT_ENDPOINT=""
fi

echo ""
ask "前端访问的 AlertManager 外部地址 (留空跳过)" "" VITE_AM_URL

# ============================================================
step "6/7" "生成配置 & 安装依赖"
# ============================================================

# 生成 SECRET_KEY
SECRET_KEY=$($PYTHON -c "import secrets; print(secrets.token_hex(32))")

# 生成 VITE_API_TARGET
VITE_API_TARGET="http://localhost:${SERVER_PORT}"

# 写 .env
echo "  写入 .env 配置文件..."
cat > .env << ENVEOF
# ============================================================
#  AM Manager — 配置文件 (由 deploy.sh 自动生成)
#  生成时间: $(date '+%Y-%m-%d %H:%M:%S')
# ============================================================

# ----- 应用 -----
APP_NAME=AM Manager
APP_VERSION=1.0.0
DEBUG=false

# ----- 服务器 -----
SERVER_HOST=0.0.0.0
SERVER_PORT=${SERVER_PORT}

# ----- 数据库 -----
DATABASE_URL=${DATABASE_URL}

# ----- JWT -----
SECRET_KEY=${SECRET_KEY}
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440

# ----- CORS -----
CORS_ORIGINS=${CORS_ORIGINS}

# ----- 预置数据源 -----
DATASOURCES=${DATASOURCES_JSON}

# ----- 系统设置 -----
ALERT_RETENTION_DAYS=90
AUTO_REFRESH_INTERVAL=30
MAX_ALERTS_PER_PAGE=500
ENABLE_WEBHOOK=true
WEBHOOK_URL=${WEBHOOK_URL}
SMTP_HOST=${SMTP_HOST}
SMTP_PORT=${SMTP_PORT}
SMTP_USER=${SMTP_USER}
SMTP_PASSWORD=${SMTP_PASSWORD}
SMTP_FROM=${SMTP_FROM}
AGENT_API_KEY=${AGENT_KEY}
AGENT_ENDPOINT=${AGENT_ENDPOINT}
DATA_RETENTION_DAYS=365
NOTIFICATION_CHANNELS=

# ----- 默认用户 -----
SEED_USERS=${SEED_USERS}

# ----- 前端 -----
VITE_API_TARGET=${VITE_API_TARGET}
VITE_ALLOWED_HOSTS=
VITE_API_TIMEOUT=30000
VITE_AM_URL=${VITE_AM_URL}
ENVEOF

ok ".env 已生成 (SECRET_KEY 已自动填充)"

# Python venv
echo ""
echo "  设置 Python 虚拟环境..."
if [ ! -d ".venv" ]; then
  $PYTHON -m venv .venv
  ok ".venv 创建完成"
else
  ok ".venv 已存在"
fi
source .venv/bin/activate

# pip install
echo "  安装 Python 依赖..."
pip install --upgrade pip -q 2>/dev/null
if [ -f backend/requirements-freeze.txt ]; then
  pip install -r backend/requirements-freeze.txt -q 2>&1 | tail -1
  ok "Python 依赖安装完成 (freeze 版本)"
else
  pip install -r backend/requirements.txt -q 2>&1 | tail -1
  ok "Python 依赖安装完成 (浮动版本)"
fi

# 创建运行时目录
mkdir -p logs .pids

echo ""

# ============================================================
step "7/7" "前端构建"
# ============================================================

if $SKIP_NPM; then
  if [ -d frontend/dist ] && [ -f frontend/dist/index.html ]; then
    ok "使用已有预编译前端 (跳过 npm build)"
  else
    fail "frontend/dist/ 不存在，无法跳过构建"
  fi
else
  echo "  安装前端依赖..."
  cd frontend
  npm install --legacy-peer-deps 2>&1 | tail -3
  ok "npm install 完成"

  echo "  构建生产版本..."
  npm run build 2>&1 | tail -5
  cd ..
  if [ -f frontend/dist/index.html ]; then
    ok "前端构建完成 → frontend/dist/"
  else
    fail "前端构建失败，检查上方错误信息"
  fi
fi

echo ""

# ============================================================
# 部署完成 - 选择启动方式
# ============================================================
echo -e "${CYAN}╔══════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║${NC}              ${GREEN}✅ 部署完成!${NC}                          ${CYAN}║${NC}"
echo -e "${CYAN}╠══════════════════════════════════════════════════╣${NC}"
echo -e "${CYAN}║${NC}  后端端口: ${BOLD}${SERVER_PORT}${NC}                               ${CYAN}║${NC}"
echo -e "${CYAN}║${NC}  前端端口: ${BOLD}5173${NC}                                   ${CYAN}║${NC}"
echo -e "${CYAN}║${NC}  管理员:   ${BOLD}${ADMIN_USER} / ${ADMIN_PASS}${NC}                   ${CYAN}║${NC}"
echo -e "${CYAN}╚══════════════════════════════════════════════════╝${NC}"
echo ""

# ---------- 启动选项 ----------
echo -e "${BOLD}选择启动方式:${NC}"
echo "  1) 后台启动 (bash start.sh)            ← 推荐"
echo "  2) 前台启动，直接看日志"
echo "  3) 注册为 systemd 服务 (开机自启)"
echo "  4) 暂不启动，我自己来"
echo ""

while true; do
  read -r -p "  请选择 [1-4]: " start_choice
  case "$start_choice" in
    1)
      echo ""
      bash "$SCRIPT_DIR/start.sh"
      break
      ;;
    2)
      echo ""
      echo -e "${YELLOW}按 Ctrl+C 停止所有服务${NC}"
      echo ""
      trap 'bash "$SCRIPT_DIR/stop.sh" 2>/dev/null; exit 0' INT TERM
      PYTHONPATH="$SCRIPT_DIR/backend" \
        python -m uvicorn app.main:app --host 0.0.0.0 --port "$SERVER_PORT" &
      BACKEND_PID=$!
      cd frontend
      npx vite preview --port 5173 --host 0.0.0.0 &
      FRONTEND_PID=$!
      cd ..
      echo "  后端 PID: $BACKEND_PID  前端 PID: $FRONTEND_PID"
      wait
      break
      ;;
    3)
      echo ""
      SYSTEMD_UNIT="/etc/systemd/system/am-manager.service"
      ask "运行服务的系统用户" "$(whoami)" SVC_USER
      sudo tee "$SYSTEMD_UNIT" > /dev/null << UNITEOF
[Unit]
Description=AM Manager Backend
After=network.target

[Service]
Type=simple
User=${SVC_USER}
WorkingDirectory=${SCRIPT_DIR}
Environment="PYTHONPATH=${SCRIPT_DIR}/backend"
ExecStart=${SCRIPT_DIR}/.venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port ${SERVER_PORT}
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNITEOF
      sudo systemctl daemon-reload
      sudo systemctl enable --now am-manager
      ok "systemd 服务已注册并启动"
      echo ""
      echo "  管理命令:"
      echo "    systemctl status am-manager"
      echo "    systemctl stop am-manager"
      echo "    journalctl -u am-manager -f"
      break
      ;;
    4)
      echo ""
      echo "  手动启动命令:"
      echo "    bash start.sh          # 后台运行"
      echo "    bash start-backend.sh  # 仅后端 (开发)"
      echo "    bash start-frontend.sh # 仅前端 (开发)"
      echo ""
      echo "  API 文档:   http://localhost:${SERVER_PORT}/docs"
      echo "  前端页面:   http://localhost:5173"
      echo "  管理账户:   ${ADMIN_USER} / ${ADMIN_PASS}"
      break
      ;;
    *)
      warn "请输入 1-4"
      ;;
  esac
done

echo ""
echo -e "${GREEN}════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}  AM Manager 部署流程全部完成!${NC}"
echo -e "${GREEN}  .env 已保存，下次直接 bash start.sh 即可启动${NC}"
echo -e "${GREEN}════════════════════════════════════════════════════${NC}"
echo ""
