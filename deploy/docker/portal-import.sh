#!/bin/sh
# 작업자 컨테이너 안에서 돈다. 포털 개편에 쓰는 가야금·거문고·양금·대금·소금·단소·피리·태평소·생황·타악 250건(약 1.5GB)을 더 받는다. 끊기면 다시 실행해도 이어진다.
set -eu
w() { node worker/cli.ts "$@"; }
base=https://files.gugak.go.kr/gugak-open/packages/audio/gugak_audio_
w list config/gugak-list.csv.gz
for p in string_etc wind_daegeum wind_piri perc; do w package $base$p.zip --only config/portal-tracks/$p.txt --concurrency 3; done
# 상주 작업자와 나눠 변환한다. 실패한 것은 간격을 두고 다시 시도한다.
for _ in 1 2 3 4; do w jobs --concurrency 1; sleep 45; done
w publish; w seed; w videos; echo "포털 음원 반입 끝"
