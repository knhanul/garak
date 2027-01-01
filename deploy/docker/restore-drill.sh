#!/usr/bin/env bash
# 덤프를 잠깐 띄운 빈 DB에 복구해 건수를 센다. 쓰고 있는 DB는 건드리지 않는다.
set -euo pipefail
f=${1:?덤프 파일을 적어 주세요}; (cd "$(dirname "$f")" && sha256sum -c --quiet "$(basename "$f").sha256")
trap 'docker rm -fv garak-drill >/dev/null 2>&1 || true' EXIT
docker run -d --name garak-drill --network none --memory 512m -e POSTGRES_USER=garak -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine >/dev/null
for _ in $(seq 60); do docker exec garak-drill pg_isready -qh 127.0.0.1 -U garak && break; sleep 1; done
docker exec -i garak-drill pg_restore -h 127.0.0.1 -U garak -d garak --no-owner --exit-on-error --single-transaction <"$f"
docker exec garak-drill psql -h 127.0.0.1 -U garak -Atc "select '음원 '||(select count(*) from audio)||', 공개 '||(select count(*) from playable)||', 구간 '||(select count(*) from segments)||', 글 '||(select count(*) from stories)"
