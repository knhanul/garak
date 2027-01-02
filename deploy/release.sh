#!/usr/bin/env bash
# 새 판을 따로 만들고, 상태 확인이 끝나야 바꾼다. 실패하면 지금 판을 그대로 둔다.
# 사용: deploy/release.sh <소스 폴더>   환경: GARAK_HOME, ENV_FILE, PORT_TRY, RESTART
set -euo pipefail
src=$(realpath "${1:?소스 폴더를 적어 주세요}"); home=${GARAK_HOME:-/srv/garak}; env_file=${ENV_FILE:-/etc/garak/web.env}; port=${PORT_TRY:-3190}; restart=${RESTART:-sudo systemctl restart garak-web garak-scheduler}
id=$(date +%Y%m%d-%H%M%S); new=$home/releases/$id; mkdir -p "$new" "$home/backups"
tar -C "$src" --exclude=./node_modules --exclude=./.next --exclude=./data --exclude=./.env --exclude=./.git -cf - . | tar -C "$new" -xf -
cd "$new"; npm ci --no-audit --no-fund --silent; npm run -s build >build.log 2>&1 || { tail -20 build.log; exit 1; }
cp -r public .next/standalone/; mkdir -p .next/standalone/.next; cp -r .next/static .next/standalone/.next/
set -a; . "$env_file"; set +a
"$new/deploy/backup.sh" "$home/backups"
node worker/cli.ts migrate
(cd .next/standalone && NODE_ENV=production PORT=$port HOSTNAME=127.0.0.1 exec node server.js) >try.log 2>&1 & pid=$!; trap 'kill $pid 2>/dev/null || true' EXIT
ok=; for _ in $(seq 40); do curl -fsS -o /dev/null "http://127.0.0.1:$port/api/health" 2>/dev/null && curl -fsS -o /dev/null "http://127.0.0.1:$port/" && { ok=1; break; }; sleep .5; done
[ -n "$ok" ] || { echo "새 판이 뜨지 않아 바꾸지 않았습니다"; tail -20 try.log; exit 1; }
kill $pid; [ -L "$home/current" ] && readlink "$home/current" >"$home/previous"
ln -sfn "$new" "$home/current.new"; mv -T "$home/current.new" "$home/current"; $restart; echo "바꿨습니다: $id"
