#!/bin/sh
set -eu

export STORAGE_PATH="${STORAGE_PATH:-/app/backend/storage}"
export AI_DATA_PATH="${AI_DATA_PATH:-/app/ai-service/data}"
export HF_HOME="${HF_HOME:-${AI_DATA_PATH}/.hf_cache}"
export AI_SERVICE_URL="${AI_SERVICE_URL:-http://127.0.0.1:8000}"

mkdir -p "${STORAGE_PATH}/repositories" "${STORAGE_PATH}/temp" "${AI_DATA_PATH}/repositories" "${HF_HOME}"

echo "[RepoPilot Render] Starting FastAPI AI service internally on 127.0.0.1:8000..."
PYTHONPATH=/app/ai-service python -m uvicorn api:app --host 127.0.0.1 --port 8000 &
AI_PID=$!

cleanup() {
  echo "[RepoPilot Render] Shutting down services..."
  kill -TERM "$AI_PID" 2>/dev/null || true
  if [ -n "${NODE_PID:-}" ]; then
    kill -TERM "$NODE_PID" 2>/dev/null || true
  fi
}

trap cleanup TERM INT

echo "[RepoPilot Render] Starting Express API & Frontend server on 0.0.0.0:${PORT:-5000}..."
cd /app/backend
node dist/server.js &
NODE_PID=$!

# Exit if either main process terminates unexpectedly
while kill -0 "$NODE_PID" 2>/dev/null; do
  if ! kill -0 "$AI_PID" 2>/dev/null; then
    echo "[RepoPilot Render] FastAPI process exited unexpectedly." >&2
    kill -TERM "$NODE_PID" 2>/dev/null || true
    wait "$NODE_PID" 2>/dev/null || true
    exit 1
  fi
  sleep 5
done

wait "$NODE_PID"
STATUS=$?
cleanup
exit "$STATUS"
