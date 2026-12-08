#!/bin/bash
# SessionStart in a Claude Code cloud session; a no-op anywhere else.
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0

# WARNING: never put the real Blob token here. The cloud environment's network secret replaces
# this placeholder on requests to blob.vercel-storage.com; @vercel/blob only reads the store id.
if [ -n "$CLAUDE_ENV_FILE" ]; then
  cat >> "$CLAUDE_ENV_FILE" <<'VARS'
export NEXT_PUBLIC_ASSETS_URL=https://d24l2zb4cwkekfpl.public.blob.vercel-storage.com
export BLOB_READ_WRITE_TOKEN=vercel_blob_rw_d24L2zB4cWKEKFpL_placeholder
export VERCEL_BLOB_API_URL=https://blob.vercel-storage.com
export AGENT_BROWSER_EXECUTABLE_PATH=/usr/bin/google-chrome
VARS
fi

cd "$CLAUDE_PROJECT_DIR" && pnpm install || true
