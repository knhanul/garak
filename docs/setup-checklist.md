# 운영자가 직접 할 일

위에서부터 하면 된다. 어느 것을 건너뛰어도 나머지는 돌아간다. 값은 채팅이나 저장소에 적지 말고 서버의 `/srv/garak/env/site.env`(누니ID는 `web.env`)에만 넣는다.

## 처음 한 번 연결할 것

| 순서 | 할 일 | 어디서 | 넣을 이름 | 하지 않으면 |
|---|---|---|---|---|
| 1 | 운영 배포 승인, PR #1과 #2 병합 | 프로젝트 대화, GitHub | | 지금 사이트가 그대로 |
| 2 | 휴대폰에서 국악 영상 이어 듣기와 YouTube 앱 전환 확인 | 배포한 사이트 | | 실제 기기 재생이 확인되지 않은 채로 남음 |
| 3 | YouTube Data API v3 키 | Google Cloud > API 및 서비스 > 사용자 인증 정보 | `YOUTUBE_API_KEY` | 공개 피드만 읽어 새 영상이 자주 빠지고, 길이를 몰라 자동 게시가 되지 않음 |
| 4 | 누니ID에 누니 국악 클라이언트 등록. 돌아올 주소 `https://garak.nuni.co.kr/auth/callback`, `https://gugak.nuni.co.kr/auth/callback` | 누니ID 관리 | `NUNI_ID_CLIENT_ID`, `NUNI_ID_CLIENT_SECRET`, `ADMIN_SUBS` | 기록이 그 기기에만 남음 |
| 5 | KOPIS 인증키 신청 | [kopis.or.kr](https://www.kopis.or.kr/) > OPEN API | `KOPIS_API_KEY` | 2027년 4월 뒤 공연이 비게 됨 |
| 6 | 국립국악원 공연정보 활용신청. 명세서의 주소도 함께 | [공공데이터포털](https://www.data.go.kr/data/15104950/openapi.do) | `GUGAK_SHOW_API_URL`, `GUGAK_SHOW_API_KEY` | KOPIS만으로 모음 |
| 7 | 공식 채널 ID와 OAuth 클라이언트 | [공식 YouTube 채널](youtube-channel.md) | `YOUTUBE_CHANNEL_ID`, `YOUTUBE_OAUTH_CLIENT_ID`, `YOUTUBE_OAUTH_CLIENT_SECRET` | 웹 편성은 그대로, 채널로 내보내지 못함 |
| 8 | 믿는 채널을 고르고 자동 게시 켜기 | 관리 > 영상, 관리 > 자동화 | | 새 영상이 후보로만 쌓여 직접 공개해야 함 |
| 9 | 채널 이름, 소개, 링크 바꾸기 | YouTube 스튜디오 | | |
| 10 | `gugak.nuni.co.kr` DNS와 Caddy | 도메인 관리, 서버. [순서](operations.md) | `SITE_URL`, `SITE_ALIASES`, `SITE_MOVED_TO` | 옛 주소로 계속 이용 |
| 선택 | 국립국악원 음원 API, AI 공급자, Telegram 봇 | | `GUGAK_API_KEY`, `AI_*`, `TELEGRAM_*` | 공개 파일, 기본 규칙, 관리 화면으로 대신 |

## 평소 저절로 되는 일

새 영상 모으기(3시간), 공연 일정과 취소(매일), 막힌 영상 내리기(매일), 오늘의 가락(매일 06시), 웹 플레이리스트(월요일), 새 채널 찾기(수요일). 자세한 때는 [자동화](automation.md)에 있다.

## 이상할 때 볼 화면

관리 첫 화면(`/admin`). ‘사람이 볼 것’이 비어 있고 예약 작업이 모두 ‘정상’이나 ‘설정 필요’면 할 일이 없다. 대처는 [운영](operations.md)의 ‘장애’에 있다.

## 연결 상태 (2027년 1월 2일)

| 대상 | 상태 |
|---|---|
| YouTube 채널 피드, 영상 확인 | 실제 연결 확인. 피드는 오류가 잦음 |
| YouTube 공식 플레이어 | 일반 영상 하나로 실제 재생 확인. 국악 영상은 실제 기기 확인 필요 |
| YouTube Data API, 공식 채널 연결과 쓰기 | 모의 검증, 설정 대기 |
| 누니ID 로그인과 동기화 | 모의 검증, 등록 대기 |
| KOPIS, 국립국악원 공연 | 모의 검증, 키 대기. 실제 응답의 항목 이름은 키를 받은 뒤 한 번 대조해야 함 |
| AI, Telegram | 모의 검증, 선택 |
| 새 도메인 | 설정 파일만 준비 |
