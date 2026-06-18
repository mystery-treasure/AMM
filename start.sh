#!/bin/bash
# ============================================================
#  AM Manager - 启动脚本 (生产模式)
#  启动后端(uvicorn) + 前端静态文件服务
#  日志写入 logs/ 目录
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# ---------- 配置 ----------
VENV_DIR=".venv"
LOGS_DIR="logs"
PID_DIR=".pids"

# ---------- 读取端口 ----------
BACKEND_PORT=$(grep -oP '^SERVER_PORT=\K.*' .env 2>/dev/null || echo 8000)
FRONTEND_PORT=5173

# ---------- 目录准备 ----------
mkdir -p "$LOGS_DIR" "$PID_DIR"

# ---------- 虚拟环境 ----------
if [ -f "$VENV_DIR/bin/activate" ]; then
  source "$VENV_DIR/bin/activate"
else
  echo "⚠ 未找到虚拟环境，使用系统 Python。建议先运行: bash install.sh"
fi

# ---------- 停止旧进程 ----------
echo ">>> 检查旧进程..."
bash "$SCRIPT_DIR/stop.sh" 2>/dev/null || true

# ==============================================
#  1. 启动后端 (FastAPI + Uvicorn)
# ==============================================
echo ">>> 启动后端 (端口 $BACKEND_PORT)..."
PYTHONPATH="$SCRIPT_DIR/backend" \
  nohup python -m uvicorn app.main:app \
    --host 0.0.0.0 \
    --port "$BACKEND_PORT" \
    >> "$LOGS_DIR/backend.log" 2>&1 &

BACKEND_PID=$!
echo "$BACKEND_PID" > "$PID_DIR/backend.pid"
echo "  ✓ 后端 PID: $BACKEND_PID  (日志: $LOGS_DIR/backend.log)"

# ==============================================
#  2. 启动前端 (vite preview 或 python http.server)
# ==============================================
echo ">>> 启动前端 (端口 $FRONTEND_PORT)..."

if [ -d frontend/dist ]; then
  # 优先用 vite preview
  if [ -f frontend/node_modules/.bin/vite ]; then
    cd frontend
    nohup npx vite preview --port "$FRONTEND_PORT" --host 0.0.0.0 \
      >> "../$LOGS_DIR/frontend.log" 2>&1 &
    FRONTEND_PID=$!
    cd ..
    echo "  ✓ 前端 PID: $FRONTEND_PID  (vite preview, 日志: $LOGS_DIR/frontend.log)"
  else
    # fallback: python http.server
    nohup python3 -m http.server "$FRONTEND_PORT" \
      --directory frontend/dist \
      >> "$LOGS_DIR/frontend.log" 2>&1 &
    FRONTEND_PID=$!
    echo "  ✓ 前端 PID: $FRONTEND_PID  (python http.server, 日志: $LOGS_DIR/frontend.log)"
  fi
  echo "$FRONTEND_PID" > "$PID_DIR/frontend.pid"
else
  echo "  ⚠ 未找到 frontend/dist/，请先运行: bash install.sh --prod"
  echo "    或使用开发模式: bash start-backend.sh & bash start-frontend.sh"
fi

# ==============================================
#  3. 等待就绪
# ==============================================
echo ""
sleep 2

# 检查后端
if kill -0 "$BACKEND_PID" 2>/dev/null; then
  echo "═══════════════════════════════════════════"
  echo "  AM Manager 已启动!"
  echo "═══════════════════════════════════════════"
  echo "  后端 API:  http://localhost:$BACKEND_PORT"
  echo "  API 文档:  http://localhost:$BACKEND_PORT/docs"
  if [ -f "$PID_DIR/frontend.pid" ]; then
    echo "  前端页面:  http://localhost:$FRONTEND_PORT"
  fi
  echo ""
  echo "  默认账户:  admin / admin123"
  echo "  查看日志:  tail -f $LOGS_DIR/backend.log"
  echo "  停止服务:  bash stop.sh"
  echo "═══════════════════════════════════════════"
else
  echo "  ✗ 后端启动失败，查看日志: cat $LOGS_DIR/backend.log"
  exit 1
fi
