#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

echo "Starting Next.js storefront (Ravan.ai voice) on http://localhost:3000 ..."
npm run dev
