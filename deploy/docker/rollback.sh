#!/usr/bin/env bash
# 바로 앞 판으로 바꾼다. 마이그레이션은 더하기만 해서 DB는 그대로 둔다.
set -euo pipefail
. "$(dirname "$0")/lib.sh"; prev=$(cat "$home/previous-tag" 2>/dev/null) || { echo "앞 판이 없습니다"; exit 1; }; now=$(tag)
docker image inspect garak-web:$prev garak-worker:$prev >/dev/null
GARAK_TAG=$prev dc up -d web worker; healthy garak-web || { echo "앞 판도 정상이 아닙니다"; exit 1; }
echo "$prev" >"$home/current-tag"; echo "$now" >"$home/previous-tag"; echo "되돌렸습니다: $prev"
