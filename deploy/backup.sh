#!/usr/bin/env bash
# DB를 덤프하고 읽을 수 있는지 확인한다. 원본과 파생본은 NAS 스냅샷이 맡는다.
set -euo pipefail
dir=${1:?백업 폴더를 적어 주세요}; : "${DATABASE_URL:?}"; mkdir -p "$dir"; f=$dir/garak-$(date +%Y%m%d-%H%M%S).dump
umask 077; pg_dump --format=custom --no-owner --dbname="$DATABASE_URL" --file="$f.part"; pg_restore --list "$f.part" >/dev/null; mv "$f.part" "$f"; (cd "$dir" && sha256sum "$(basename "$f")" >"$(basename "$f").sha256")
# 14일이 지난 이 스크립트의 덤프만 지우고, 마지막 세 개는 날짜와 관계없이 남긴다.
ls -1t "$dir"/garak-*.dump 2>/dev/null | tail -n +4 | while read -r old; do [ -n "$(find "$old" -mtime +14)" ] && rm -f "$old" "$old.sha256"; done || true
echo "$f"
