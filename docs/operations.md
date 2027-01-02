# 운영

서버는 공용 Caddy와 컨테이너로 돌아가므로 운영은 아래 ‘Docker 배포’를 쓴다. 나머지 절의 systemd 방식은 호스트에 직접 설치할 때의 대안이며, 그 순서는 로컬 PostgreSQL 16에서 배포, 실패한 판의 전환 차단, 되돌리기, 백업, 복구까지 시험했다. Caddy와 systemd 설정은 실제 서버에서 적용해 보지 않았다.

## Docker 배포

`/srv/garak` 아래에 `src`(이 저장소), `env`(값, 0700), `backups`, `nas/garak`(NAS 전용 마운트)을 둔다. 컨테이너는 `garak-web`, `garak-scheduler`, `garak-worker`, `garak-db` 넷이고 호스트 포트를 열지 않는다. NAS 폴더에는 `.garak-nas` 파일이 있어야 쓴다. 연결이 끊겨 빈 폴더만 보이면 수집이 멈추고 웹은 캐시로 이어 간다. 마운트에는 `noserverino`를 넣는다. 이 NAS는 서로 다른 파일에 같은 inode 번호를 준 적이 있어, 없으면 쓴 직후 다른 파일을 읽을 수 있다.

```bash
deploy/docker/init.sh        # 처음 한 번. 폴더와 환경 파일
deploy/docker/release.sh     # 빌드, 백업, 마이그레이션, 시험 실행, 전환
deploy/docker/rollback.sh    # 바로 앞 판으로
deploy/docker/site-env.sh    # env/site.env 만들기. release.sh가 부른다
deploy/docker/backup.sh      # garak-backup.timer가 매일 04:40에 실행
deploy/docker/restore-drill.sh <덤프>   # 임시 DB에 복구해 건수 확인
```

첫 반입은 `GARAK_TAG=$(cat /srv/garak/current-tag) docker compose -f deploy/docker/compose.yml run -d --name garak-import worker sh deploy/docker/first-import.sh`. 진행은 `docker logs garak-import`로 본다. Caddy에는 `deploy/docker/garak.caddy`만 더하고 검사한 뒤 다시 읽힌다. 환경 파일을 고친 뒤에는 `docker compose up -d --force-recreate web worker scheduler`로 다시 띄운다. 관리 주소는 `docker exec garak-worker node worker/cli.ts admin-link`로 만든다.

### 누니 국악 3.0으로 올리기

운영 배포는 승인을 받은 뒤에 한다.

1. `release.sh`를 실행한다. `env/site.env`가 없으면 만든다(토큰 열쇠와 알림 비밀값은 그 자리에서 만들고 나머지는 주석). 백업하고 `007_gugak3.sql`과 편성 15개의 규칙을 더한 뒤, 시험 컨테이너가 정상이면 바꾸고 `garak-scheduler`를 켠다.
2. YouTube, KOPIS, 문화데이터광장 키는 관리 > 연결에서 넣는다. 다시 띄우지 않아도 된다. 같은 이름이 `site.env`에도 있으면 관리 화면의 값을 먼저 쓴다. 값은 `TOKEN_KEY`로 잠겨 있어 이 열쇠를 바꾸면 모두 다시 넣어야 한다. 나머지는 `env/site.env`에 발급받은 값만 `#`을 지우고 채운 뒤 세 컨테이너를 다시 띄운다. 값이 하나도 없어도 서비스는 열리고, 채널 피드로 새 영상을 모은다.
3. 확인: `/api/health`의 `scheduler`가 `true`, 홈의 오늘의 가락, 관리 첫 화면의 예약 작업 열한 줄.
4. 관리 > 영상에서 채널 등급을 확인하고, 관리 > 자동화에서 자동 게시를 켠다. 켜지 않으면 새 영상은 후보로만 쌓인다.

`rollback.sh`는 앞 판에 예약 실행기가 없으면 `garak-scheduler`를 내린다. DB는 그대로 두며 앞 판은 더해진 표를 보지 않는다. 앞 판으로 돌아간 동안 이용자의 새 목록은 화면에 없지만 DB에 남아 있고, 다시 올리면 보인다.

### gugak.nuni.co.kr로 옮기기

1. DNS의 `gugak`을 이 서버로 돌리고, 공용 Caddy에 `deploy/docker/gugak.caddy`를 더해 검사한 뒤 다시 읽힌다. `garak.caddy`는 그대로 둔다.
2. 누니ID에 `https://gugak.nuni.co.kr/auth/callback`을, Google 클라이언트에 `https://gugak.nuni.co.kr/auth/youtube/callback`을 더한다.
3. `env/site.env`에 `SITE_ALIASES=https://gugak.nuni.co.kr`을 넣고 다시 띄운다. 두 주소가 같은 DB를 쓴다. 새 주소에서 로그인, 소리, 영상, 관리를 확인한다.
4. 확인이 끝나면 `SITE_URL=https://gugak.nuni.co.kr`, `SITE_ALIASES=https://garak.nuni.co.kr`, `SITE_MOVED_TO=https://gugak.nuni.co.kr`로 바꾼다. 대표 주소와 사이트맵이 새 주소가 되고, 옛 주소에 기록이 남은 이용자에게 ‘기록 옮기기’가 보인다.
5. 옛 주소를 통째로 넘겨주지 않는다. 브라우저에만 있는 찜과 메모는 주소를 따라가지 않기 때문이다. 충분히 옮겨 간 뒤에도 `/me`, `/auth`, `/api`는 넘기지 않는다.

되돌릴 때는 `SITE_URL`을 옛 주소로 돌리고 `SITE_MOVED_TO`를 지운다. 새 주소에서 쓴 기록은 같은 DB에 남는다.

### 포털 개편 판으로 올리기

1. `release.sh`가 백업한 뒤 `006_portal.sql`과 영상 64편, 공연 45건, 글, 재생목록을 더한다. 표와 열을 더하기만 하므로 `rollback.sh`로 앞 판에 돌아가도 그대로 동작한다.
2. 새 음원 250건(약 1.5GB, 제1유형)을 받는다. 그전에는 가야금·거문고·타악의 소리와 그 소리를 쓰는 글 일부가 비어 있다.
   `GARAK_TAG=$(cat /srv/garak/current-tag) docker compose -f deploy/docker/compose.yml run -d --name garak-portal-import worker sh deploy/docker/portal-import.sh`
3. `/api/health`, 홈, 갈래 재생, 영상 창, 관리 > 영상을 확인한다.

로컬에서 앞 판의 DB(목록 10,012건)를 백업하고 새 판으로 올린 뒤, 그 백업을 빈 DB에 복구했고, 새 판의 DB에 앞 판 코드를 붙여 주요 아홉 주소가 열리는 것까지 시험했다. 2027년 1월 2일 운영에 올렸다(판 `9e71ee7`, 앞 판 `a9b75ff`). 250건을 실패 없이 받아 243건을 공개했고, 악기 목록에 없는 바라 5건과 대피리 2건은 보류했다. 서버에서 실제로 되돌려 보지는 않았다.

## 영상과 공연

예약 작업의 시각, 실패했을 때의 동작, 켜고 끄는 것은 [자동화](automation.md)에 있다. `YOUTUBE_API_KEY`가 없으면 공개 피드와 oEmbed를 쓴다. 이때 영상 길이를 몰라 자동 게시 조건을 지나지 못하고 후보로 남는다.

공연은 관리 > 연결에서 KOPIS나 문화데이터광장 키를 넣으면 날마다 모은다. 둘 다 없으면 관리 > 공연에서 넣은 것만 보인다. 처음 넣은 45건은 국립국악원 서울의 2027년 1~4월 일정이므로, 키를 연결하지 않는다면 4월 전에 다음 일정을 넣어야 한다.

## 배치

| 위치 | 하는 일 |
|---|---|
| VPS | 웹, PostgreSQL, 재생 파일 캐시(기본 2GB). NAS `garak/` 읽기 전용 |
| NAS에 쓸 수 있는 기기 | `garak-worker`. 원본 보관, 변환, 분석 |
| NAS | `original/` `web/` `analysis/` `backups/` |

NAS는 WireGuard 안에서만 연다. VPS의 연결이 읽기 전용이면 권한을 넓히지 말고 작업자를 NAS 쪽에 둔다. 관리 화면의 올리기를 쓰려면 두 기기가 `INBOX_ROOT`를 함께 봐야 한다. 그렇지 않으면 작업자 쪽에서 `folder` 명령으로 반입한다.

## 환경변수

Docker에서는 `env/web.env`, `env/worker.env`와 셋이 함께 읽는 `env/site.env`에 둔다. 새로 생긴 값은 모두 `site.env`에 넣는다. 관리 화면도 이 값으로 연결 상태를 보여 준다. 직접 설치할 때는 `/etc/garak/web.env`, `/etc/garak/worker.env`(소유 root:garak, 0640)에 둔다.

| 이름 | 쓰는 곳 | 설명 |
|---|---|---|
| `DATABASE_URL` | 둘 다 | PostgreSQL |
| `SITE_URL` | 웹 | `https://garak.nuni.co.kr` |
| `NAS_ROOT` | 둘 다 | NAS `garak` 폴더의 절대 경로 |
| `MEDIA_CACHE_ROOT`, `MEDIA_CACHE_MAX_MB` | 웹 | 캐시 위치와 상한 |
| `INBOX_ROOT` | 둘 다 | 관리 화면에서 올린 파일을 잠시 두는 곳 |
| `NAS_MIN_FREE_GB` | 작업자 | 남은 용량이 이보다 적으면 수집을 멈춘다 |
| `SITE_ALIASES`, `SITE_MOVED_TO` | 웹 | 함께 여는 다른 주소, 옮겨 갈 새 주소 |
| `NUNI_ID_CLIENT_ID`, `NUNI_ID_CLIENT_SECRET` | 웹 | 누니ID에 등록한 클라이언트. 돌아올 주소는 `https://garak.nuni.co.kr/auth/callback` |
| `ADMIN_SUBS` | 웹 | 관리자로 둘 누니ID의 `sub`, 쉼표로 나눔 |
| `ADMIN_LINK_ENABLED` | 웹 | 1회용 관리 주소를 받을지. 누니ID를 연결하면 0 |
| `GUGAK_API_KEY` | 작업자, 실행기 | 공공데이터포털 [국악 음원 데이터 조회](https://www.data.go.kr/data/15179480/openapi.do) 활용신청 키. 관리 > 연결에서 등록하면 이 값보다 먼저 쓴다 |
| `GUGAK_API_LIST_URL` | 작업자, 실행기 | 명세서에 적힌 목록 조회의 전체 주소. 관리 > 연결에서 키와 함께 등록한다 |
| `GUGAK_API_LIST_OP` | 작업자 | 목록 조회 기능의 경로 이름. 공개 안내에 경로가 없어 `getAudioList`를 임시로 쓴다. 활용신청 뒤 명세서의 값으로 바꾼다 |
| `YOUTUBE_API_KEY` | 둘 다 | YouTube Data API v3. 목록과 영상 상태 읽기 |
| `YOUTUBE_FEED_BASE`, `YOUTUBE_OEMBED_BASE` | 시험 | 모의 서버로 바꿀 때만. 운영에는 두지 않는다 |
| `YOUTUBE_CHANNEL_ID` | 셋 다 | 공식 채널. 연결한 계정의 채널이 다르면 쓰지 않는다 |
| `YOUTUBE_OAUTH_CLIENT_ID`, `_SECRET` | 셋 다 | 공식 채널 연결. 토큰은 관리 화면에서 받아 DB에 잠가 둔다. `_REFRESH_TOKEN`은 앞 판에서 쓰던 방식이며 그대로 읽는다 |
| `TOKEN_KEY` | 셋 다 | 32자 이상. 토큰을 잠그는 열쇠. 웹과 실행기가 같아야 한다 |
| `YOUTUBE_PUSH_SECRET` | 셋 다 | 업로드 알림의 서명 확인. 받는 주소는 `/api/youtube/push` |
| `KOPIS_API_KEY` | 실행기 | [KOPIS](https://www.kopis.or.kr/) 전국 공연 |
| `GUGAK_SHOW_API_URL`, `GUGAK_SHOW_API_KEY` | 실행기 | [국립국악원 공연정보](https://www.data.go.kr/data/15104950/openapi.do). 주소는 활용신청 뒤 명세서에서 확인해 넣는다. 키를 비우면 `GUGAK_API_KEY`를 쓴다 |
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | 실행기 | 선택. [AI 묶음 규격](ai-exchange.md) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | 실행기 | 선택. 이상 알림. 기존 봇의 설정은 바꾸지 않는다 |

## 음원 반입

```bash
npm run worker -- list <AI국악음원 목록 CSV>          # 10,012건의 이름과 건별 이용조건
npm run worker -- package <ZIP 경로나 https 주소>      # 라벨과 원본 반입. --only 목록파일, --limit N, --labels-only
npm run worker -- folder <폴더>                        # manifest.csv, 번호.json, 번호.wav
npm run worker -- jobs                                 # 변환
npm run worker -- publish                              # 이용조건이 확인되고 변환이 끝난 것만 공개
npm run worker -- seed                                 # 비교 묶음과 글
```

다시 실행해도 늘어나지 않고 이미 받은 것은 건너뛴다. 운영자가 고친 이름, 구간, 이용조건은 덮어쓰지 않는다. 공공누리 제2유형 601건은 서비스의 상업성 판단이 끝날 때까지 반입해도 공개하지 않는다.

변환은 5번 실패하면 격리되고 관리 화면 ‘손볼 것’에 나온다. 원인을 고친 뒤 ‘다시 시도’를 누른다.

## 배포와 되돌리기

```bash
sudo -u garak deploy/release.sh <받은 소스 폴더>   # 빌드, 백업, 마이그레이션, 시험 실행, 전환
sudo -u garak deploy/rollback.sh                   # 바로 앞 판으로
```

`release.sh`는 새 판이 3190번에서 정상으로 응답해야 `current`를 바꾼다. 마이그레이션은 열과 표를 더하기만 해서 앞 판도 그대로 동작한다. 열을 없애는 변경은 두 번에 나눠 배포한다. `garak` 계정에는 `systemctl restart garak-web garak-scheduler`만 sudo로 허용한다.

처음 한 번: `/srv/garak`, `/var/cache/garak`, `/var/lib/garak/inbox`를 `garak` 소유로 만들고, `deploy/*.service`를 `/etc/systemd/system`에, `deploy/Caddyfile`의 블록을 기존 Caddy 설정 끝에 더한 뒤 `caddy validate`로 확인하고 다시 읽힌다. HAEGUM 블록은 바꾸지 않는다.

## 백업과 복구

```bash
DATABASE_URL=... deploy/backup.sh <NAS>/garak/backups    # 매일 cron
deploy/restore.sh <덤프> <비어 있는 DB 주소>
```

복구는 비어 있는 DB에만 한다. 복구한 DB로 웹을 따로 띄워 `/api/health`와 음원 하나를 확인한 뒤 `DATABASE_URL`을 바꾼다. 분기마다 한 번 연습한다. 원본과 변환본은 NAS 스냅샷으로 지킨다. 변환본은 원본에서 다시 만들 수 있다.

## 장애

| 상황 | 이용자에게 보이는 것 | 할 일 |
|---|---|---|
| 문화데이터광장에 연결하지 못함 | KOPIS와 손으로 넣은 일정은 그대로 | 2027-01-02 운영 서버에서 `api.kcisa.kr`의 80과 443이 모두 시간 초과였다. 한국 통신망에서 열리는지 먼저 확인한다. 거기서 열리면 이 서버의 IP가 막힌 것이라 키를 바꿔도 풀리지 않는다 |
| NAS 끊김 | 캐시에 있는 소리, 글, YouTube는 그대로. 없는 소리는 ‘다시 듣기’ | WireGuard와 마운트 확인. `/api/health`의 `nas` |
| 권리 회수 요청 | 회수 즉시 검색, 직접 주소, 글, 비교에서 사라짐 | 관리 > 음원 > 회수하기. NAS 원본은 따로 판단해 지운다 |
| YouTube 목록이 비공개로 바뀜 | 마지막 정보를 보이다 30일 뒤 곡 정보만 지움 | 관리 > 재생목록에서 내리거나 바꾼다 |
| YouTube 사용량 초과 | 영향 없음 | 동기화는 태평양 시간 자정 뒤 그 자리부터 이어 간다 |
| 예약 실행기가 멈춤 | 마지막으로 정한 편성과 공연이 그대로 | `docker logs garak-scheduler`, 다시 띄우기. 놓친 작업은 켜지면 바로 한 번씩 돈다 |
| 한 작업만 거푸 실패 | 없음 | 관리 첫 화면의 까닭을 보고 고친 뒤 ‘지금 실행’. 급하면 그 작업만 멈춘다 |
| 공식 채널 권한 만료 | 없음 | [공식 YouTube 채널](youtube-channel.md)의 ‘다시 연결’ |
| 잘못 공개된 영상이 있음 | 내리는 즉시 모든 화면에서 빠짐 | 관리 > 영상 > 내리기나 제외. 제외하면 다시 올라오지 않는다 |
