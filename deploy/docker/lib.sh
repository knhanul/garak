# 다른 스크립트가 불러 쓴다.
home=${GARAK_HOME:-/srv/garak}; export GARAK_HOME=$home
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
tag() { cat "$home/current-tag" 2>/dev/null || echo none; }
dc() { GARAK_TAG=${GARAK_TAG:-$(tag)} docker compose -f "$here/compose.yml" "$@"; }
healthy() { for _ in $(seq 60); do [ "$(docker inspect -f '{{.State.Health.Status}}' "$1" 2>/dev/null)" = healthy ] && return 0; sleep 1; done; return 1; }
