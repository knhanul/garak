#!/bin/sh
# 작업자 컨테이너 안에서 돈다. 첫 음원을 받아 변환하고 공개한다. 끊기면 다시 실행해도 이어진다.
set -eu
w() { node worker/cli.ts "$@"; }
base=https://files.gugak.go.kr/gugak-open/packages/audio/gugak_audio_
w seed; w list config/gugak-list.csv.gz
for p in string_etc wind_daegeum wind_piri; do w package $base$p.zip --only config/first-tracks/$p.txt --concurrency 3; done
for _ in 1 2; do w package ${base}string_haegeum.zip --concurrency 4; done
# 상주 작업자와 나눠 변환한다. 실패한 것은 간격을 두고 다시 시도한다.
for _ in 1 2 3 4; do w jobs --concurrency 1; sleep 45; done
w publish; w seed; echo "첫 반입 끝"
