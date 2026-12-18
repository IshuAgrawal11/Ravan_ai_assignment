#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

echo "Starting AgentScope Nova Voice Agent on http://127.0.0.1:8000 ..."
"$ROOT_DIR/agentscope_agent/.venv/bin/uvicorn" agentscope_agent.server:app --host 127.0.0.1 --port 8000 --reload &
AGENT_PID=$!

cleanup() {
  echo "Stopping AgentScope server..."
  kill "$AGENT_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Starting Next.js storefront on http://localhost:3000 ..."
npm run dev
