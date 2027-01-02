#!/usr/bin/env bash
# 처음 한 번. 폴더와 환경 파일을 만든다. 이미 있는 파일은 건드리지 않고 값은 화면에 내지 않는다.
set -euo pipefail
. "$(dirname "$0")/lib.sh"
mkdir -p "$home/env" "$home/backups" "$home/nas/garak"; chmod 700 "$home/env" "$home/backups"; umask 077
[ -e "$home/env/db.env" ] || printf 'POSTGRES_USER=garak\nPOSTGRES_DB=garak\nPOSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 24)" >"$home/env/db.env"
pw=$(sed -n 's/^POSTGRES_PASSWORD=//p' "$home/env/db.env"); url=postgres://garak:$pw@garak-db:5432/garak
common="DATABASE_URL=$url
SITE_URL=https://garak.nuni.co.kr
NAS_ROOT=/nas/garak
NAS_MARKER=.garak-nas
INBOX_ROOT=/inbox
YOUTUBE_API_KEY="
[ -e "$home/env/web.env" ] || printf '%s\nMEDIA_CACHE_ROOT=/cache\nMEDIA_CACHE_MAX_MB=2048\nNUNI_ID_ISSUER=https://id.nuni.co.kr\nNUNI_ID_CLIENT_ID=\nNUNI_ID_CLIENT_SECRET=\nADMIN_SUBS=\nADMIN_LINK_ENABLED=1\n' "$common" >"$home/env/web.env"
[ -e "$home/env/worker.env" ] || printf '%s\nNAS_MIN_FREE_GB=20\nWORKER_CONCURRENCY=2\nGUGAK_API_KEY=\n' "$common" >"$home/env/worker.env"
"$here/site-env.sh"
echo "준비됨: $home"
