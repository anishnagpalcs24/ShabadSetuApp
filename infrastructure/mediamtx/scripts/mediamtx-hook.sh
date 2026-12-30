#!/bin/sh
# Signed lifecycle hook invoked by MediaMTX on runOnReady / runOnNotReady
# Usage: mediamtx-hook.sh <ready|not_ready> <media_path>
set -eu

EVENT="${1:-}"
STREAM_PATH="${2:-}"

if [ -z "$EVENT" ] || [ -z "$STREAM_PATH" ]; then
  exit 0
fi

if [ -z "${BACKEND_BASE_URL:-}" ] || [ -z "${MEDIAMTX_WEBHOOK_SECRET:-}" ]; then
  echo "[mediamtx-hook] BACKEND_BASE_URL or MEDIAMTX_WEBHOOK_SECRET not set; skipping event ${EVENT}" >&2
  exit 0
fi

TARGET_URL="${BACKEND_BASE_URL%/}/api/v1/live-streams/mediamtx/events"
PAYLOAD="{\"event\":\"${EVENT}\",\"path\":\"${STREAM_PATH}\"}"

# Try curl first (falls back to wget on minimal Alpine containers)
if command -v curl >/dev/null 2>&1; then
  curl -fsS --max-time 15 \
    -X POST \
    -H "Content-Type: application/json" \
    -H "x-mediamtx-secret: ${MEDIAMTX_WEBHOOK_SECRET}" \
    -d "$PAYLOAD" \
    "$TARGET_URL" >/dev/null || echo "[mediamtx-hook] webhook failed for ${EVENT} ${STREAM_PATH}" >&2
elif command -v wget >/dev/null 2>&1; then
  wget -q -T 15 -O /dev/null \
    --header="Content-Type: application/json" \
    --header="x-mediamtx-secret: ${MEDIAMTX_WEBHOOK_SECRET}" \
    --post-data="$PAYLOAD" \
    "$TARGET_URL" || echo "[mediamtx-hook] webhook failed for ${EVENT} ${STREAM_PATH}" >&2
else
  echo "[mediamtx-hook] Neither curl nor wget is available inside container." >&2
fi
