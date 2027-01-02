# Claude Code 작업 환경과 원문 확인처

> 보관 문서. 지금 기준이 아니다. 이 문서를 근거로 기능을 지우거나 화면을 되돌리지 않는다. 지금 기준은 [문서 안내](../README.md)에 있다.

프로젝트 루트에 .claude/skills/garak-design/SKILL.md가 보이는지 확인한다. 전용 스킬은 외부 플러그인과 독립적으로 동작한다. 외부 도구는 이 ZIP에 포함되지 않는다. 이미 설치된 도구부터 사용하고, 설치는 출처와 권한을 확인해 허용된 환경에서만 진행한다.

## 조합

- Claude Code에서 /garak-design 으로 전용 스킬을 호출한다. 자동 인식이 지연되면 새 세션을 열거나 해당 문서를 직접 읽는다.
- Anthropic Frontend Design 설치 명령은 아래 첫 줄이다. 두 번째 줄은 외부 Impeccable의 마켓플레이스 등록이다. 이후 /plugin에서 Impeccable을 선택해 설치한다. 설치 방식과 지원 명령은 현재 버전의 원문을 우선한다.
- Webapp Testing은 Anthropic 공식 저장소의 해당 스킬과 실행 조건을 확인하고 사용한다. 미설치 시 프로젝트의 Playwright 또는 동등 도구로 실제 화면을 검증한다.

```text
/plugin install frontend-design@claude-plugins-official
/plugin marketplace add pbakaus/impeccable
```

작업 예시는 아래와 같다. 한 번에 하나씩 현재 렌더링된 화면을 대상으로 사용하며, 각 명령 뒤 수정하고 다시 확인한다.

```text
/garak-design
/impeccable init
/impeccable critique 모바일 홈에서 첫 시선과 재생 버튼의 위치를 평가해줘
/impeccable adapt 360px 화면에서 소리 비교와 하단 탭이 충돌하지 않게 조정해줘
/impeccable audit 키보드와 화면 읽기, 확대, 동작 감소, 음원 실패 상태를 점검해줘
/impeccable polish 한글 제목의 줄바꿈과 재생 중 피드백을 다듬어줘
```

## 참고 링크

- [Claude Code 프로젝트 스킬](https://code.claude.com/docs/en/skills) · [플러그인 설치](https://code.claude.com/docs/en/plugins/install)
- [Frontend Design](https://github.com/anthropics/claude-plugins-official/blob/main/plugins/frontend-design/README.md) · [Impeccable](https://github.com/pbakaus/impeccable) · [Webapp Testing](https://github.com/anthropics/skills/tree/main/skills/webapp-testing)
- [국립국악원 음원 API](https://www.data.go.kr/data/15179480/openapi.do) · [해금 묶음](https://www.data.go.kr/data/15179578/fileData.do) · [악기 단독 사진](https://www.data.go.kr/data/15179596/fileData.do) · [공공누리 조건](https://www.kogl.or.kr/info/license.do)
- [YouTube 재생목록](https://developers.google.com/youtube/data/guides/implementation/playlists) · [공식 플레이어](https://developers.google.com/youtube/iframe_api_reference) · [개발자 정책](https://developers.google.com/youtube/terms/developer-policies) · [Premium 안내](https://support.google.com/youtube/answer/6308116?hl=ko)
