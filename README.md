# 누니 가락

내 악기로 연주할 음악을 찾아 YouTube 재생목록으로 이어 듣고, 국립국악원 음원으로 시김새를 귀로 비교하는 서비스입니다. HAEGUM과 코드, DB, 배포가 분리되어 있습니다.

## 실행

필요한 것: Node.js 22.18 이상, PostgreSQL 16, ffmpeg.

```bash
npm ci
cp .env.example .env          # DATABASE_URL 등 값을 채운다. Git에 올리지 않는다
npm run db:migrate
npm run worker -- seed
npm run dev                   # http://localhost:3100
```

음원이 없으면 소리 목록이 비어 있습니다. 국립국악원 공개 파일을 반입하는 방법은 [운영 문서](docs/operations.md)에 있습니다. 비교 묶음과 글은 그 음원을 쓰므로 반입한 뒤 `seed`를 한 번 더 실행합니다.

관리 화면은 `ADMIN_LINK_ENABLED=1`로 켠 서버에서 `npm run admin:link`가 만든 1회용 주소(10분)로 들어가거나, 누니 ID 연결 뒤 `ADMIN_SUBS`에 적은 계정으로 들어갑니다.

## 확인

```bash
npm run typecheck && npm run lint
npm test                      # 단위·통합. garak_test DB 필요
npm run build && npm run test:e2e   # 브라우저. garak_e2e DB 필요
```

시험은 합성한 음원과 모의 서버(`tests/mock`)만 쓰고, 이름이 `_test`, `_e2e`로 끝나지 않는 DB는 비우지 않습니다.

## 구조

- `app/`, `components/` 화면. `app/admin`은 관리 화면
- `lib/` 재생기, 음향 처리, 자료 조회, 로그인, YouTube
- `worker/` 수집, 변환, 공공 API. 웹과 따로 실행한다
- `db/migrations/` 더하기만 하는 마이그레이션
- `deploy/` Caddy, systemd, 배포, 백업, 복구, 되돌리기
- `docs/garak/` 제품과 디자인 기준, [디자인 결정 기록](docs/garak/design/record.md)

악기 사진과 음원은 국립국악원 자료이며 공공누리 제1유형입니다. 글꼴 Pretendard는 SIL OFL 1.1입니다.
