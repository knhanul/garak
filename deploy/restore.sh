#!/usr/bin/env bash
# 비어 있는 DB에만 복구한다. 쓰고 있는 DB를 덮어쓰지 않는다.
set -euo pipefail
f=${1:?덤프 파일을 적어 주세요}; url=${2:?복구할 빈 DB 주소를 적어 주세요}
(cd "$(dirname "$f")" && sha256sum -c --quiet "$(basename "$f").sha256")
n=$(psql "$url" -Atc "select count(*) from information_schema.tables where table_schema='public'"); [ "$n" = 0 ] || { echo "비어 있지 않은 DB입니다. 멈춥니다"; exit 1; }
pg_restore --no-owner --exit-on-error --single-transaction --dbname="$url" "$f"
psql "$url" -Atc "select '음원 '||(select count(*) from audio)||', 공개 '||(select count(*) from playable)||', 구간 '||(select count(*) from segments)||', 글 '||(select count(*) from stories)||', 저장 '||(select count(*) from user_saves)"
