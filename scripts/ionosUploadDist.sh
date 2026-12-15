#!/usr/bin/env bash
# Upload Vite dist/ to IONOS via SFTP. Content first, then manifest and stamps.
set -euo pipefail

: "${SFTP_HOST:?SFTP_HOST required}"
: "${SFTP_USER:?SFTP_USER required}"
: "${REMOTE_DIR:?REMOTE_DIR required}"

REMOTE="${REMOTE_DIR:-/}"
if [ "${REMOTE}" != "/" ]; then
  REMOTE="${REMOTE%/}"
fi
PORT="${SFTP_PORT:-22}"
DIST_DIR="$(cd dist && pwd)"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [ ! -d "$DIST_DIR" ] || [ ! -f "$DIST_DIR/index.html" ]; then
  echo "::error::dist/ is missing or incomplete (expected index.html)" >&2
  exit 1
fi

mkdir -p "${HOME}/.ssh"
chmod 700 "${HOME}/.ssh"
KNOWN_HOSTS="${HOME}/.ssh/known_hosts"
if [ -z "${IONOS_SSH_HOST_KEY:-}" ]; then
  echo "::error::IONOS_SSH_HOST_KEY is required. Pin the IONOS host key and set StrictHostKeyChecking=yes." >&2
  exit 1
fi
printf '%s\n' "$IONOS_SSH_HOST_KEY" > "$KNOWN_HOSTS"
chmod 600 "$KNOWN_HOSTS"

export KNOWN_HOSTS DIST_DIR REMOTE PORT SFTP_HOST SFTP_USER SFTP_PASS SFTP_KEY
node "$ROOT/scripts/lib/ionosUpload.mjs"
echo "Upload complete (planned SFTP to ${REMOTE})"
