# CLAUDE.md — band-master

악기를 모아 밴드를 키우는 음악 테마 증분 방치형 웹 게임. 사용자의 개인 프로젝트다.

**새 세션이면 먼저 `docs/HANDOFF.md`를 읽는다.** 현재 상태와 다음 할 일이 거기 있다.

## 문서

- 설계서: `docs/superpowers/specs/2026-12-08-band-master-design.md`
- 구현 계획: `docs/superpowers/plans/`
- 결정 기록: docs/decisions.md (Claude가 정한 것 — 사용자 검토용)
- v2 로드맵: 설계서 7장

## 명령

- `npm run dev` — 개발 서버(http://localhost:5173/band-master/), 개발 도구(시간 ×10·×100, 음표 지급)가 보인다
- `npx vitest run` — 전체 테스트(밸런스 시뮬레이터 포함)
- `npm run sim` — 시뮬레이터만, 결과 숫자를 출력(첫 곡 + 확인형)
- `npm run sim:week` — 틈틈이 확인형 시뮬레이터(하루 5번 접속, 첫 앨범·엔딩 일수)
- `npm run build` — 타입 검사 + 배포 빌드(`dist/`)
- 커밋 전에 `npx vitest run`과 `npm run build`가 모두 통과해야 한다
- 타입 검사는 `npm run build` 또는 `npx tsc --noEmit`. `tsc -b`는 쓰지 않는다(소스 옆에 .js를 만든다)

## 코드 지도

`src/content`(숫자 표: 악기·업그레이드·장르·장르 규칙·트리·페달·마일스톤·밸런스) → `src/core`(순수 게임 로직: 상태·생산·구매·패드·tick·곡 완성·앨범·프레스티지 층·작곡 트리·페달·루퍼·해금·자동화·효과 합산) → `src/save`(직렬화·저장소·세이브 코드·오프라인) → `src/ui`(`game.ts` 루프·행동, React 화면: 악기·업그레이드·작곡·선곡·앨범·설정 탭, 알림, 엔딩) · `src/sim`(가상 플레이어, 분량 테스트) · `src/music`(음계·코드·음높이 이론) · `src/audio/jam`(곡 틀·패턴·BGM 규칙·마디 편곡) · `src/audio/engine`(시계·스케줄러·믹서·신스/GM 백엔드) · `src/audio/controller.ts`(게임과 소리를 잇는 컨트롤러) · `src/audio/settings.ts`(음소거·볼륨 저장). 소리 출처는 `docs/sound-credits.md`. 각 파일 맨 위 한국어 주석이 설명서다.

## 규칙

- 사용자에게는 한국어로 보고한다.
- 시작할 때 `git pull`, 자리를 뜨기 전에 commit + push.
- 큰 작업이 끝날 때마다 `docs/HANDOFF.md`를 갱신하고 커밋한다.
- 개인 경로·저작물은 저장소에 올리지 않는다(공개 저장소).
- 테스트를 약하게 하지 않는다(단언 빼기·문턱 낮추기·skip). 꼭 필요하면 사용자 승인 뒤에만.
