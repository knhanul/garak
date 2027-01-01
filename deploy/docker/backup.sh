#!/usr/bin/env bash
# DB를 덤프하고 읽을 수 있는지 확인한 뒤, NAS가 연결돼 있으면 한 벌 더 둔다.
set -euo pipefail
. "$(dirname "$0")/lib.sh"; umask 077; n=garak-$(date +%Y%m%d-%H%M%S).dump; f=$home/backups/$n
docker exec garak-db pg_dump -U garak -d garak --format=custom --no-owner >"$f.part"
docker exec -i garak-db pg_restore --list <"$f.part" >/dev/null; mv "$f.part" "$f"; (cd "$home/backups" && sha256sum "$n" >"$n.sha256")
trim() { ls -1t "$1"/garak-*.dump 2>/dev/null | tail -n +4 | while read -r o; do [ -n "$(find "$o" -mtime +14)" ] && rm -f "$o" "$o.sha256"; done || true; }
trim "$home/backups"
if [ -e "$home/nas/garak/.garak-nas" ]; then mkdir -p "$home/nas/garak/backups"; cp "$f" "$f.sha256" "$home/nas/garak/backups/"; (cd "$home/nas/garak/backups" && sha256sum -c --quiet "$n.sha256"); trim "$home/nas/garak/backups"; else echo "NAS가 없어 서버에만 두었습니다" >&2; fi
echo "$f"
