#!/bin/bash
# ============================================================
#  AM Manager - 停止脚本
#  停止所有后台服务进程
# ============================================================
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

PID_DIR=".pids"
STOPPED=0

# 停止 backend
if [ -f "$PID_DIR/backend.pid" ]; then
  PID=$(cat "$PID_DIR/backend.pid")
  if kill -0 "$PID" 2>/dev/null; then
    kill "$PID" 2>/dev/null && echo "  ✓ 已停止后端 (PID: $PID)"
    STOPPED=1
  else
    echo "  - 后端进程已不存在 (PID: $PID)"
  fi
  rm -f "$PID_DIR/backend.pid"
fi

# 停止 frontend
if [ -f "$PID_DIR/frontend.pid" ]; then
  PID=$(cat "$PID_DIR/frontend.pid")
  if kill -0 "$PID" 2>/dev/null; then
    kill "$PID" 2>/dev/null && echo "  ✓ 已停止前端 (PID: $PID)"
    STOPPED=1
  else
    echo "  - 前端进程已不存在 (PID: $PID)"
  fi
  rm -f "$PID_DIR/frontend.pid"
fi

# 兜底: 按端口杀
for port in 8000 8102 5173; do
  PIDS=$(lsof -ti :"$port" 2>/dev/null || true)
  if [ -n "$PIDS" ]; then
    for p in $PIDS; do
      kill "$p" 2>/dev/null && echo "  ✓ 已停止端口 $port (PID: $p)"
      STOPPED=1
    done
  fi
done

if [ "$STOPPED" -eq 0 ]; then
  echo "  没有运行中的 AM Manager 服务"
fi
