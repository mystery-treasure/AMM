#!/bin/bash
# ============================================================
#  AM Manager - 状态检查
# ============================================================
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

PID_DIR=".pids"
BACKEND_PORT=$(grep -oP '^SERVER_PORT=\K.*' .env 2>/dev/null || echo 8000)
FRONTEND_PORT=5173

echo "═══════════════════════════════════"
echo "  AM Manager 服务状态"
echo "═══════════════════════════════════"

# 后端
if [ -f "$PID_DIR/backend.pid" ]; then
  PID=$(cat "$PID_DIR/backend.pid")
  if kill -0 "$PID" 2>/dev/null; then
    echo "  后端: ✓ 运行中 (PID: $PID, 端口: $BACKEND_PORT)"
  else
    echo "  后端: ✗ 已停止 (stale PID: $PID)"
  fi
else
  # 尝试端口检测
  if command -v ss &>/dev/null; then
    PID=$(ss -tlnp 2>/dev/null | grep ":$BACKEND_PORT " | grep -oP 'pid=\K\d+' | head -1)
  elif command -v netstat &>/dev/null; then
    PID=$(netstat -tlnp 2>/dev/null | grep ":$BACKEND_PORT " | awk '{print $NF}' | grep -oP '\d+' | head -1)
  else
    PID=""
  fi
  if [ -n "$PID" ]; then
    echo "  后端: ✓ 运行中 (PID: $PID, 端口: $BACKEND_PORT, 无PID文件)"
  else
    echo "  后端: ✗ 未运行"
  fi
fi

# 前端
if [ -f "$PID_DIR/frontend.pid" ]; then
  PID=$(cat "$PID_DIR/frontend.pid")
  if kill -0 "$PID" 2>/dev/null; then
    echo "  前端: ✓ 运行中 (PID: $PID, 端口: $FRONTEND_PORT)"
  else
    echo "  前端: ✗ 已停止 (stale PID: $PID)"
  fi
else
  if command -v ss &>/dev/null; then
    PID=$(ss -tlnp 2>/dev/null | grep ":$FRONTEND_PORT " | grep -oP 'pid=\K\d+' | head -1)
  elif command -v netstat &>/dev/null; then
    PID=$(netstat -tlnp 2>/dev/null | grep ":$FRONTEND_PORT " | awk '{print $NF}' | grep -oP '\d+' | head -1)
  else
    PID=""
  fi
  if [ -n "$PID" ]; then
    echo "  前端: ✓ 运行中 (PID: $PID, 端口: $FRONTEND_PORT, 无PID文件)"
  else
    echo "  前端: ✗ 未运行"
  fi
fi

# 健康检查
echo ""
if command -v curl &>/dev/null; then
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:$BACKEND_PORT/api/settings/health" 2>/dev/null || echo "000")
  if [ "$HTTP_CODE" = "200" ]; then
    echo "  API 健康: ✓ (HTTP $HTTP_CODE)"
  else
    echo "  API 健康: ✗ (HTTP $HTTP_CODE)"
  fi
else
  echo "  API 健康: ? (curl 未安装)"
fi

# 日志提示
echo ""
echo "  后端日志: tail -f logs/backend.log"
echo "  前端日志: tail -f logs/frontend.log"
