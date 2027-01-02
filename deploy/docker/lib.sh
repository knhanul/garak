# 다른 스크립트가 불러 쓴다.
home=${GARAK_HOME:-/srv/garak}; export GARAK_HOME=$home
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
tag() { cat "$home/current-tag" 2>/dev/null || echo none; }
dc() { GARAK_TAG=${GARAK_TAG:-$(tag)} docker compose -f "$here/compose.yml" "$@"; }
healthy() { for _ in $(seq 60); do [ "$(docker inspect -f '{{.State.Health.Status}}' "$1" 2>/dev/null)" = healthy ] && return 0; sleep 1; done; return 1; }
# 앞 판에는 예약 실행기가 없을 수 있다. 있으면 함께 켜고, 없으면 멈춘다.
has_scheduler() { docker run --rm --network none garak-worker:"$1" grep -q 'scheduler:' worker/cli.ts; }
up() { if has_scheduler "$1"; then GARAK_TAG=$1 dc up -d web worker scheduler; else docker rm -f garak-scheduler >/dev/null 2>&1 || true; GARAK_TAG=$1 dc up -d web worker; fi; }
