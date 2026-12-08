# 인수인계 — 현재 상태와 다음 할 일

- 최종 갱신: 2026-12-08

## 1. 지금 상태

- 계획 1(핵심 루프) 완료: 박자 패드·악기 5종·업그레이드 15개·곡 완성·저장/백업/세이브 코드·오프라인(1시간)·화면·개발 도구·첫 곡 시뮬레이터
- 계획 1은 `feat/plan1`, 작업은 `feat/plan2`에서 이어 가는 중(main 병합 전)
- 세이브 보호: 새 버전 세이브 보호·읽을 수 없는 세이브 보관·저장 실패 안내
- 결정 기록 `docs/decisions.md`
- 계획 2(배경 잼) 완료: 락·블루스 배경 잼(단계 1~5, 형식 벌스·코러스·브레이크), SF2 실제 악기(받는 동안 신스로 재생), BGM 규칙(세기 상한·흔들기·필·크래시), 탭·구매 소리, 음소거·볼륨, 개발 도구의 잼 장르 고르기
- **귀로 아직 안 들어 봄 — 사용자 청취 필요**(음색·패턴·믹스 값은 모두 Claude가 정한 첫 값)
- 테스트 334개 통과(`npx vitest run`)
- 첫 곡 시뮬레이터: 계속 플레이 기준 86.0분, `FIRST_SONG_GOAL = 1e10`
- 설계서 `docs/superpowers/specs/2026-12-08-band-master-design.md`, 계획 `docs/superpowers/plans/`

## 2. 다음 할 일

1. 계획 3(진행 시스템) 작성·실행
2. 계획 4(나머지 장르 + 밸런스)
3. 사용자 플레이·청취 후 수정 목록 반영
4. GitHub 공개 저장소 만들기(사용자) → remote 연결 → 아래 '배포 순서' 따라 하기

### 배포 순서(처음 한 번)

1. `main`을 먼저 push해 기본 브랜치로 만든다
2. GitHub Settings → Pages → Source를 "GitHub Actions"로 바꾼다
3. Actions 탭에서 deploy 워크플로를 `Run workflow`로 다시 실행한다(첫 실행은 Pages가 꺼져 있어 실패할 수 있음)

## 3. 미룬 메모

- 자동 세이브 동기화(GitHub Gist 등)는 v1 뒤 후보
- 탭 두 개 동시 실행 시 마지막 저장이 이김(결정 기록 7)
- 새 버전 세이브가 있으면 세이브 코드 가져오기도 그 세이브를 덮어쓰지 않음(새 버전 게임에서 새로 고침이 해결책)
- UI 접근성(탭 화살표 키 이동·aria-controls) 미구현

## 4. 다른 PC에서 시작하는 법

1. `git clone https://github.com/songminhyeong1-sys/band-master C:\dev\band-master`
2. `npm install`
3. `npx vitest run`으로 확인 → `npm run dev`
4. 이 파일과 설계서를 읽고 이어 간다
