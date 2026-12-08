#!/usr/bin/env bash
# Deploy 7wickets client → guru98.co  — Vultr guru99-vultr 65.20.81.213 (2026-11-08; purana AWS 13.205.168.12 band)
# Server path: /var/www/clientGuru
#
# Usage:
#   ./deploy-guru98.sh                    # ssh password maangega
#   SSHPASS='…' ./deploy-guru98.sh        # sshpass se (password yahan file me MAT likhna)
# Rollback: ssh root@65.20.81.213 'rm -rf /var/www/clientGuru && mv /var/www/clientGuru.prev /var/www/clientGuru'
set -euo pipefail
cd "$(dirname "$0")"

HOST="root@65.20.81.213"
DEST="/var/www/clientGuru"
SRC="build"

CTL="/tmp/g7w-%h"   # chhota path (macOS socket path limit)
SSH=(ssh -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20 \
     -o ControlMaster=auto -o ControlPath="$CTL" -o ControlPersist=120)
if [ -n "${SSHPASS:-}" ] && command -v sshpass >/dev/null; then SSH=(sshpass -e "${SSH[@]}"); fi
trap 'ssh -o ControlPath="$CTL" -O exit "$HOST" 2>/dev/null || true' EXIT

echo "▶ Login check ($HOST) …"
"${SSH[@]}" "$HOST" true || { echo "✗ Login fail — password galat? SSHPASS single quotes me do: SSHPASS='…' $0"; exit 1; }

echo "🔨 Building (npx vite build --mode guru98)…"
npx vite build --mode guru98
[ -f "$SRC/index.html" ] || { echo "✗ $SRC/index.html missing — build fail"; exit 1; }

# naya build pehle $DEST.new me; poora utre tabhi swap (beech me toote to live safe)
REMOTE="set -e; rm -rf '$DEST.new'; mkdir -p '$DEST.new'; tar xzf - -C '$DEST.new'; \
  find '$DEST.new' \\( -name '._*' -o -name '.DS_Store' \\) -delete; \
  [ -f '$DEST.new/index.html' ] || { echo 'index.html missing after unpack'; exit 1; }; \
  chown -R www-data:www-data '$DEST.new'; chmod -R a+rX '$DEST.new'; \
  rm -rf '$DEST.prev'; if [ -d '$DEST' ]; then mv '$DEST' '$DEST.prev'; fi; mv '$DEST.new' '$DEST'"

echo "📤 Uploading → $HOST:$DEST …"
COPYFILE_DISABLE=1 tar --no-xattrs -czf - -C "$SRC" . | "${SSH[@]}" "$HOST" "$REMOTE"

echo "✅ Deploy done → guru98.co (+ www)"
