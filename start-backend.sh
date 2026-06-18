#!/bin/bash
cd "$(dirname "$0")"
# 从 .env 读取端口，默认 8102
PORT=$(grep -oP '^SERVER_PORT=\K.*' .env 2>/dev/null || echo 8102)
PYTHONPATH="$PWD/backend" python -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT" --reload
