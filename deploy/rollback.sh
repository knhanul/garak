#!/usr/bin/env bash
# 바로 앞 판으로 되돌린다. 마이그레이션은 더하기만 하므로 DB는 그대로 둔다.
set -euo pipefail
home=${GARAK_HOME:-/srv/garak}; restart=${RESTART:-sudo systemctl restart garak-web garak-scheduler}
prev=$(cat "$home/previous"); [ -f "$prev/.next/standalone/server.js" ] || { echo "되돌릴 판이 없습니다"; exit 1; }
readlink "$home/current" >"$home/previous.new"; ln -sfn "$prev" "$home/current.new"; mv -T "$home/current.new" "$home/current"; mv "$home/previous.new" "$home/previous"; $restart; echo "되돌렸습니다: $(basename "$prev")"
