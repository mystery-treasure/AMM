#!/bin/bash
# ============================================================
#  AM Manager - 一键安装脚本 (本地开发 / 快速体验)
#  用法: bash install.sh [--dev|--prod] [--skip-npm] [--skip-pip]
#  生产模式(--prod): pip install + npm build, 用 dist/ 静态文件
#  开发模式(--dev):  pip install + npm install (不build, 用 vite dev)
#  默认: --prod
#
#  ⚠ 公司环境首次部署请用:  bash deploy.sh  (交互式配置)
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

MODE="prod"
SKIP_NPM=false
SKIP_PIP=false
VENV_DIR=".venv"

# ---------- parse args ----------
for arg in "$@"; do
  case "$arg" in
    --dev)   MODE="dev" ;;
    --prod)  MODE="prod" ;;
    --skip-npm) SKIP_NPM=true ;;
    --skip-pip) SKIP_PIP=true ;;
    --help|-h)
      echo "用法: bash install.sh [--dev|--prod] [--skip-npm] [--skip-pip]"
      echo "  --dev   开发模式 (不build前端)"
      echo "  --prod  生产模式 (build前端到dist/)"
      echo "  --skip-npm  跳过 npm install"
      echo "  --skip-pip  跳过 pip install"
      exit 0 ;;
  esac
done

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║   AM Manager - 一键安装 (mode: $MODE)  ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ==============================================
#  1. 环境检查
# ==============================================
echo "[1/6] 检查运行环境..."

# Python
if command -v python3 &>/dev/null; then
  PYTHON=python3
elif command -v python &>/dev/null; then
  PYTHON=python
else
  echo "  ✗ 未找到 Python3。请安装 Python 3.10+"
  exit 1
fi
PY_VER=$($PYTHON --version 2>&1 | grep -oP '\d+\.\d+')
echo "  ✓ Python $PY_VER  ($(command -v $PYTHON))"

# pip
if ! $PYTHON -m pip --version &>/dev/null; then
  echo "  ✗ pip 不可用，请安装 python3-pip"
  exit 1
fi
echo "  ✓ pip 可用"

# Node.js
if [ "$SKIP_NPM" = false ]; then
  if command -v node &>/dev/null; then
    NODE_VER=$(node --version)
    echo "  ✓ Node $NODE_VER  ($(command -v node))"
  else
    echo "  ✗ 未找到 Node.js。请安装 Node 18+"
    echo "    提示: 如不需前端构建，使用 --skip-npm"
    exit 1
  fi

  if command -v npm &>/dev/null; then
    NPM_VER=$(npm --version)
    echo "  ✓ npm $NPM_VER"
  else
    echo "  ✗ npm 不可用"
    exit 1
  fi
fi

echo ""

# ==============================================
#  2. Python 虚拟环境
# ==============================================
echo "[2/6] 设置 Python 虚拟环境..."
if [ -d "$VENV_DIR" ]; then
  echo "  - 虚拟环境已存在: $VENV_DIR"
else
  $PYTHON -m venv "$VENV_DIR"
  echo "  ✓ 创建虚拟环境: $VENV_DIR"
fi

# activate
source "$VENV_DIR/bin/activate"
echo "  ✓ 虚拟环境已激活"

echo ""

# ==============================================
#  3. pip install
# ==============================================
if [ "$SKIP_PIP" = false ]; then
  echo "[3/6] 安装 Python 依赖..."
  pip install --upgrade pip -q
  if [ -f backend/requirements-freeze.txt ]; then
    pip install -r backend/requirements-freeze.txt
    echo "  ✓ pip install (freeze 版本) 完成"
  elif [ -f backend/requirements.txt ]; then
    pip install -r backend/requirements.txt
    echo "  ✓ pip install 完成"
  else
    echo "  ✗ 未找到 requirements.txt"
    exit 1
  fi
  echo ""
else
  echo "[3/6] 跳过 pip install (--skip-pip)"
  echo ""
fi

# ==============================================
#  4. 配置文件
# ==============================================
echo "[4/6] 准备配置文件..."

if [ ! -f .env ]; then
  if [ -f .env.example ]; then
    cp .env.example .env
    echo "  ✓ 从 .env.example 创建 .env"
  else
    echo "  ✗ 缺少 .env.example，无法自动创建配置"
    exit 1
  fi

  # 自动生成 SECRET_KEY
  NEW_KEY=$($PYTHON -c "import secrets; print(secrets.token_hex(32))")
  if [[ "$OSTYPE" == "darwin"* ]]; then
    sed -i '' "s/^SECRET_KEY=.*/SECRET_KEY=$NEW_KEY/" .env
  else
    sed -i "s/^SECRET_KEY=.*/SECRET_KEY=$NEW_KEY/" .env
  fi
  echo "  ✓ SECRET_KEY 已自动生成"
  echo ""
  echo "  ⚠ 请编辑 .env 文件，按需修改:"
  echo "    - SERVER_PORT        后端端口 (默认 8000)"
  echo "    - CORS_ORIGINS       允许的前端域名"
  echo "    - DATASOURCES        数据源连接地址"
  echo "    - SEED_USERS         默认账户密码"
else
  echo "  - .env 已存在，跳过"
fi

echo ""

# ==============================================
#  5. 前端安装
# ==============================================
if [ "$SKIP_NPM" = false ]; then
  echo "[5/6] 安装前端依赖..."
  cd frontend
  npm install --legacy-peer-deps
  echo "  ✓ npm install 完成"
  cd ..

  if [ "$MODE" = "prod" ]; then
    echo "  构建生产版本..."
    cd frontend
    npm run build
    cd ..
    echo "  ✓ 前端构建完成 → frontend/dist/"
  fi
  echo ""
else
  echo "[5/6] 跳过前端安装 (--skip-npm)"
  echo ""
fi

# ==============================================
#  6. 完成
# ==============================================
echo "[6/6] ✅ 安装完成!"
echo ""
echo "╔══════════════════════════════════════════╗"
echo "║           启动命令                       ║"
echo "╠══════════════════════════════════════════╣"
echo "║                                          ║"

if [ "$MODE" = "dev" ]; then
  echo "║  开发模式 (两个终端):                    ║"
  echo "║    终端1: bash start-backend.sh          ║"
  echo "║    终端2: bash start-frontend.sh         ║"
  echo "║    前端: http://localhost:5173            ║"
else
  echo "║  生产模式:                               ║"
  echo "║    bash start.sh                         ║"
  echo "║    访问: http://localhost:8000            ║"
fi

echo "║                                          ║"
echo "║  API 文档: http://localhost:8000/docs     ║"
echo "║  默认账户: admin / admin123              ║"
echo "║  停止服务: bash stop.sh                  ║"
echo "╚══════════════════════════════════════════╝"
echo ""
