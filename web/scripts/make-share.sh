#!/bin/sh
# Regenerates public/share.jpg (the picture WhatsApp shows for a shared link) from scripts/share.html. Needs Google Chrome.
set -e
cd "$(dirname "$0")/.."
TMP="$(mktemp -d)"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
  --user-data-dir="$TMP/profile" --window-size=1200,630 --virtual-time-budget=3000 --screenshot="$TMP/share.png" "file://$PWD/scripts/share.html" 2>/dev/null
sips -s format jpeg -s formatOptions 85 "$TMP/share.png" --out public/share.jpg >/dev/null
rm -rf "$TMP"
echo "public/share.jpg written"
