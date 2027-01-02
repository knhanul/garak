#!/usr/bin/env bash
# 웹과 예약 실행기가 함께 읽는 env/site.env. 없을 때만 만들고, 이미 있으면 건드리지 않는다.
# 값이 없는 이름은 주석으로 둔다. 빈 값을 적으면 web.env, worker.env의 값을 지우기 때문이다.
set -euo pipefail
home=${GARAK_HOME:-/srv/garak}; f=$home/env/site.env; [ -e "$f" ] && exit 0; umask 077; mkdir -p "$home/env"
cat >"$f.new" <<EOF
# 공식 채널 토큰을 잠그는 열쇠. 바꾸면 공식 채널을 다시 연결해야 한다.
TOKEN_KEY=$(openssl rand -hex 32)
YOUTUBE_PUSH_SECRET=$(openssl rand -hex 24)
# 아래는 발급받은 것만 앞의 # 을 지우고 채운다. 설명은 docs/operations.md
# YOUTUBE_API_KEY=
# YOUTUBE_CHANNEL_ID=
# YOUTUBE_OAUTH_CLIENT_ID=
# YOUTUBE_OAUTH_CLIENT_SECRET=
# KOPIS_API_KEY=
# GUGAK_SHOW_API_URL=
# GUGAK_SHOW_API_KEY=
# GUGAK_API_KEY=
# AI_BASE_URL=
# AI_API_KEY=
# AI_MODEL=
# TELEGRAM_BOT_TOKEN=
# TELEGRAM_CHAT_ID=
# SITE_URL=https://gugak.nuni.co.kr
# SITE_ALIASES=https://garak.nuni.co.kr
# SITE_MOVED_TO=
EOF
mv "$f.new" "$f"; echo "만들었습니다: $f"
