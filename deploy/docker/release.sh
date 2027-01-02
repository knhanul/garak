#!/usr/bin/env bash
# 이 소스로 이미지를 만들고, 백업과 마이그레이션 뒤 시험 컨테이너가 정상일 때만 바꾼다.
set -euo pipefail
. "$(dirname "$0")/lib.sh"; src=$(cd "$here/../.." && pwd)
new=$(git -C "$src" rev-parse --short=12 HEAD); [ -z "$(git -C "$src" status --porcelain)" ] || { echo "커밋하지 않은 변경이 있어 멈춥니다"; exit 1; }
old=$(tag)
for t in web worker; do docker build ${BUILD_ARGS:-} --target $t -t garak-$t:$new "$src"; done
export GARAK_TAG=$new; "$here/site-env.sh"
dc up -d --no-recreate --wait db
[ "$old" = none ] || "$here/backup.sh"
dc run --rm --no-deps -T worker node worker/cli.ts migrate
dc run --rm --no-deps -T worker node worker/cli.ts seed
trap 'docker rm -f garak-try >/dev/null 2>&1 || true' EXIT
# 시험 컨테이너는 DB 네트워크에만 붙어 바깥에서 보이지 않는다.
docker run -d --name garak-try --network garak_db --env-file "$home/env/web.env" --env-file "$home/env/site.env" garak-web:$new >/dev/null
healthy garak-try && docker exec garak-try node -e "fetch('http://127.0.0.1:3100/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" || { echo "새 판이 뜨지 않아 바꾸지 않았습니다"; docker logs --tail 30 garak-try; exit 1; }
docker rm -f garak-try >/dev/null
if up "$new" && healthy garak-web; then
  [ "$old" = none ] || [ "$old" = "$new" ] || echo "$old" >"$home/previous-tag"
  echo "$new" >"$home/current-tag"; echo "바꿨습니다: $new"
else
  echo "바꾼 뒤 상태가 좋지 않습니다"; docker logs --tail 30 garak-web || true
  [ "$old" = none ] || { up "$old"; echo "앞 판으로 돌렸습니다: $old"; }; exit 1
fi
