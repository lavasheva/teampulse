#!/bin/sh
set -eu
export WEB_ORIGIN="${WEB_ORIGIN:-${RENDER_EXTERNAL_URL:?Set RENDER_EXTERNAL_URL or WEB_ORIGIN}}"
export GITHUB_CALLBACK_URL="${GITHUB_CALLBACK_URL:-$WEB_ORIGIN/api/auth/github/callback}"
node node_modules/prisma/build/index.js migrate deploy
if [ -n "${TEAMPULSE_DEFENSE_IMPORT:-}" ]; then
  node /app/render-import.cjs
fi
exec node dist/main.js
