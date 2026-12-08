# Band Master 계획 4 — 펑크·메탈·재즈와 1~2주 밸런스 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 펑크·메탈·재즈의 실제 음악(진행·패턴·음색), 그리고 "틈틈이 확인하는" 플레이어 시뮬레이터로 분량 목표(첫 곡 1~2시간, 첫 앨범 3~4일, 엔딩 1~2주)에 숫자를 맞춘다.

**Architecture:** 음악은 계획 2의 데이터 구조에 표만 더한다(`genres.ts`, `patterns/*.ts`). 계획 3이 둔 "음악 없는 장르는 락 소리" 대체 규칙을 없앤다. 시뮬레이터는 `src/sim`에 새 가상 플레이어(하루 5번 접속)를 두고 실제 core 함수만 쓴다. 밸런스는 `src/content/balance.ts`·`tree.ts`·`pedals.ts`의 숫자만 바꾼다.

**설계서:** 1.7(장르 표), 1.9(분량 목표), 3.3~3.4, 5.2(시뮬레이터)

**작성 방식:** 계획 2·3과 같다. 패턴 표는 글자 그대로 넣는다.

---

### Task 1: 사운드폰트 넓히기

**Files:** Modify `scripts/make-sf2.mjs`, `src/audio/engine/gmMap.ts`, `public/soundfont/band-master.sf2`(다시 생성), `docs/sound-credits.md`

- 음역을 원래대로: 30 디스토션 기타 [40, 88], 34 피크 베이스 [28, 60], 89 패드 [36, 96]. 그 밖은 그대로.
- 크기 상한 `GM_BANK_MAX_BYTES`를 12 MB로(결정 기록: 메탈에 디스토션·피크 베이스가 필요하고 8 MB 안에 안 들어감. 한 번 받으면 브라우저 캐시).
- 원본 경로는 실행할 때 인자로만(저장소에 적지 않음). 생성 후 크기를 보고하고, 12 MB를 넘으면 89의 음역만 [36, 84]로 다시 줄인다.
- gmMap 테스트(크기·스크립트 목록 일치·장르 프로그램 포함)가 통과해야 한다.

- [ ] Commit `feat(audio): 사운드폰트에 메탈용 음역 되살림(상한 12 MB)`

---

### Task 2: 장르 데이터 — 펑크·메탈·재즈

**Files:** Modify `src/content/genres.ts`, `genres.test.ts`, `src/audio/jam/patternFormat.ts`(보이싱 하나 추가), `patternFormat.test.ts`, `src/core/song.ts`, `src/audio/jam/spec.ts`(대체 규칙 제거) + 테스트

- `GenreId = 'rock' | 'blues' | 'funk' | 'metal' | 'jazz'`(= GameGenreId와 같아짐. `genreRules.ts`의 GameGenreId는 `GenreId`를 다시 내보내게 바꿔도 된다). `songMusicOf`·`jamSpec`의 "GENRES에 없으면 락" 대체 규칙을 지운다(이제 모두 있음).
- 새 보이싱 `'upper'`: r = nearestMidi(root, register); [r + tones[1], r + (7음 10·11 있으면 그것, 없으면 tones[2]), r + (14 있으면 14, 없으면 12)], 오름차순. 테스트: I9(E, 60) → [68, 74, 78], i7(E, 60) → [67, 74, 76]. (E = 64가 60에 가장 가깝다: 64. 64+4=68, 64+10=74, 64+14=78 / 64+3=67, 64+10=74, 64+12=76)

**펑크**: name '펑크', bpm [95, 115], swing 0, keys ['E','A','D','G','C'], form [verse 8, chorus 8, verse 8, chorus 8, break 4], leadScale 'mixolydian', leadScaleMinor 'dorian', kit 'standard', programs { bass: 33, rhythm: 27, keys: 4, lead: 27 }, gain 1.

| id | tier | bars |
|---|---|---|
| funk-minor-vamp | 0 | i7 · i7 · i7 · i7 |
| funk-dom-vamp | 0 | I9 · I9 · I9 · I9 |
| funk-dorian | 1 | i7 · IV9 · i7 · IV9 |
| funk-two | 1 | I9 · I9 · IV9 · IV9 |
| funk-move | 3 | i7 · i7 · bVII9 · IV9 |
| funk-mixo | 3 | I9 · bVII9 · I9 · bVII9 |
| funk-ext | 6 | i9 · IV9 · i9 · bVII9 |
| funk-turn | 6 | I9 · IV9 · bVII9 · IV9 |

**메탈**: name '메탈', bpm [110, 140], swing 0, keys ['E','D','A','B','C'], form 락과 같음, leadScale 'minor', leadScaleMinor 'minor', kit 'standard', programs { bass: 34, rhythm: 30, keys: 89, lead: 30 }, gain 0.85.

| id | tier | bars |
|---|---|---|
| metal-aeolian | 0 | i · bVI · bVII · i |
| metal-gallop | 0 | i · i · bVI · bVII |
| metal-phrygian | 1 | i · bII · i · bII |
| metal-descend | 1 | i · bVII · bVI · V |
| metal-chromatic | 3 | i · bII · bIII · bII |
| metal-power | 3 | i · bIII · bVII · bVI |
| metal-harmonic | 6 | i · bVI · iv · V |
| metal-dim | 6 | i · ii° · bVI · V |

**재즈**: name '재즈', bpm [100, 140], swing 1/3, keys ['C','F','Bb','Eb','G'], form [verse 12, chorus 12, verse 12, chorus 12], leadScale 'major', leadScaleMinor 'dorian', kit 'jazz', programs { bass: 32, rhythm: 27, keys: 0, lead: 4 }, gain 1.

| id | tier | bars |
|---|---|---|
| jazz-251 | 0 | ii7 · V7 · Imaj7 · Imaj7 |
| jazz-1625 | 0 | Imaj7 · vi7 · ii7 · V7 |
| jazz-minor | 1 | i7 · i7 · iiø7 · V7 |
| jazz-turn | 1 | ii7 · V7 · Imaj7 · VI7 |
| jazz-rhythm | 3 | Imaj7 · VI7 · ii7 · V7 · iii7 · VI7 · ii7 · V7 |
| jazz-dim | 3 | Imaj7 · #i°7 · ii7 · V7 |
| jazz-blues | 6 | I7 IV7 I7 [v7, I7] · IV7 #iv°7 I7 VI7 · ii7 V7 [I7, VI7] [ii7, V7] |
| jazz-backdoor | 6 | Imaj7 · IV7 · iv7 · bVII7 |

- genres.test의 기존 검사(모든 코드 해석·형식 길이 배수·키·tier 0 존재)가 다섯 장르 모두에 돈다. 추가: 메탈 진행은 모두 소문자 i로 시작 / 재즈 형식 48마디.

- [ ] Commit `feat(content): 펑크·메탈·재즈 장르 데이터, upper 보이싱`

---

### Task 3: 펑크·메탈·재즈 패턴

**Files:** Create `src/audio/jam/patterns/funk.ts`, `metal.ts`, `jazz.ts`; Modify `patterns/index.ts`, 패턴 테스트(다섯 장르로), `gmMap.test.ts`의 음역 검사가 다섯 장르를 돌게

**펑크 (16칸)**

드럼:
| 단계 | 레인 |
|---|---|
| 1 | kick `X.........X.....` |
| 2 | kick `X.........X.....` · snare `....X.......X...` |
| 3 | kick `X.........X.....` · snare `....X.......X...` · hat `x.x.x.x.x.x.x.x.` |
| 4 | kick `X..x......X..x..` · snare `....X..o.o..X...` · hat `xxxxxxxxxxxxxxxx` |
| 5 | kick `X..x..X...X..x..` · snare `....X..o.o..X..o` · hat `xoxoxoxoXoxoxoxo` |
| fill | kick `X.........X.....` · snare `....X...xxXxXXXX` |
| break | kick `X.........X.....` · hat `x.x.x.x.x.x.x.x.` |

베이스(register 40): 1 `R---------------` · 2 `R-------R-------` · 3 `R..R..R.R..R..R.` · 4 `R..R..8.R.R.7...` · 5 `R.8R..7.R.5.8.R.`

리듬기타(voicing upper, register 60): 1 `....X.......X...` · 2 `....X..x....X..x` · 3 `x.x.X.x.x.x.X.x.` · 4 `x.xxX.x.x.xxX.x.` · 5 `x.xxX.xxx.xxX.x.`

키보드(일렉 피아노, register 60): 1 comp seventh `X---------------` · 2 comp seventh `X-------....X---` · 3 comp seventh `..X-....X-..X-..` · 4 arp `1.3.2.4.1.3.2.4.` · 5 arp `1.2.3.4.5.4.3.2.`

리드(register [64, 86], maxStep 2): 락과 같은 phraseEvery·phraseBars·cells.

**메탈 (16칸)**

드럼:
| 단계 | 레인 |
|---|---|
| 1 | kick `X.......X.......` |
| 2 | kick `X.......X.......` · snare `....X.......X...` |
| 3 | kick `X.......X.......` · snare `....X.......X...` · hat `x.x.x.x.x.x.x.x.` |
| 4 | kick `X.X...X.X.X...X.` · snare `....X.......X...` · hat `x.x.x.x.x.x.x.x.` |
| 5 | kick `XxXxXxXxXxXxXxXx` · snare `....X.......X...` · ride `x.x.x.x.x.x.x.x.` |
| fill | kick `X...X...........` · snare `........xxxxXXXX` · tomHi `..X...X.........` |
| break | kick `X.......X.......` · ride `x...x...x...x...` |

베이스(register 28): 1 `R-------R-------` · 2 `R---R---R---R---` · 3 `R.R.R.R.R.R.R.R.` · 4 `RRR.RRR.RRR.R.R.` · 5 `RRRRRRRRRRRR8.5.`

리듬기타(voicing power, register 40): 1 `X---------------` · 2 `X-------X-------` · 3 `X.x.X.x.X.x.X.x.` · 4 `X.xxX.xxX.xxX.xx` · 5 `XxxxXxxxXxx.X.x.`

키보드(패드, register 60): 1·2·3 comp triad `X---------------` · 4·5 comp triad `X-------X-------`

리드(register [64, 88], maxStep 2): 락과 같은 phraseEvery·phraseBars·cells.

**재즈 (8칸, 스윙)**

드럼:
| 단계 | 레인 |
|---|---|
| 1 | ride `x.x.x.x.` |
| 2 | ride `x.xxx.xx` |
| 3 | ride `x.xxx.xx` · hat `..x...x.` |
| 4 | ride `x.xxx.xx` · hat `..x...x.` · kick `o.......` · snare `.......o` |
| 5 | ride `X.xxX.xx` · hat `..x...x.` · kick `o...o...` · snare `...o...o` |
| fill | kick `o.......` · snare `..x.xxX.` · tomHi `....x...` |
| break | ride `x.x.x.x.` · hat `..x...x.` |

베이스(register 40): 1 `R-------` · 2 `R---5---` · 3 `R-R-5-5-` · 4 `R-3-5-A-` · 5 `R-5-6-A-`

리듬기타(voicing shell, register 52): 1 `X-------` · 2 `X---X---` · 3 `x-x-x-x-` · 4 `x-X-x-X-` · 5 `.xX-.xX-`

키보드(피아노, register 60): 1 comp seventh `X-------` · 2 comp seventh `X..X----` · 3 comp seventh `..X-..X-` · 4 arp `1.2.3.4.` · 5 comp seventh `X..X..X.`

리드(register [62, 84], maxStep 2): 락과 같은 phraseEvery·phraseBars·cells.

- 패턴 테스트(길이·문자·쉬는 마디 비율·단계별 드럼 타격 수 비감소)가 다섯 장르 모두 통과. (메탈 드럼 단계 5는 kick 16 + snare 2 + ride 8 = 26 ≥ 단계 4의 17)
- gmMap 음역 검사(모든 장르·숙련도 0·1·3·6, 악기 100대, 형식 한 바퀴): 프로그램 음역 밖 음이 없다(필요하면 계획 2 검토 때 생긴 옥타브 접기가 처리).
- 재즈 킷: `GM_KIT_PROGRAM.jazz = 32`가 이미 있음 — 장르 설정 이벤트가 드럼 출력에 킷 32를 보내는지 테스트 하나.

- [ ] Commit `feat(jam): 펑크·메탈·재즈 패턴`

---

### Task 4: 틈틈이 확인형 시뮬레이터

**Files:** Create `src/sim/checkin.ts`, `src/sim/checkin.test.ts`; Modify `package.json`(`"sim:week": "vitest run src/sim/checkin.test.ts --reporter=verbose"`), `src/sim/bot.ts`(공용 함수 내보내기만)

**가상 플레이어 규칙**
- 하루에 5번 접속: 9·12·15·18·21시, 한 번에 `SESSION_MIN = 10`분. 첫날 첫 접속만 120분(처음 앉아서 계속 하는 플레이 — 설계서 1.9의 첫 곡 기준).
- 접속 중: 1초마다 — 박마다 패드(정박률 0.7, bot.ts와 같은 방식), `tick(s, 1, nowWall)`, `bestChoice`로 살 수 있는 만큼 산다. 루퍼가 해금되면 루퍼 녹음(정박 4번 → loop)을 한 번 하고 그 뒤에는 `looperGain`을 매초 더한다.
- 접속 시작·끝마다 "정리": 살 수 있는 작곡 트리 노드를 싼 것부터 모두 / 페달은 가장 싼 다음 레벨부터 팬이 허락하는 만큼, 장착 우선순위 overdrive → chorus → compressor → delay → reverb / 곡 완성이 되면 바로 완성(다음 곡 장르: 이번 앨범에서 아직 안 쓴 열린 장르 중 goalMult가 가장 작은 것, 다 썼으면 pointMult/goalMult^0.5가 가장 큰 것) / 앨범 발매가 되면 바로 / 자동 곡 완성이 해금되면 켜고 minPoints 1 / 매니저는 모두 켬.
- 접속 사이: `applyOffline(s, 사이 시간, nowWall)`(한도는 게임 규칙대로).
- 기록: 첫 곡·첫 앨범·각 앨범·엔딩(앨범 5)의 게임 내 경과 시간(초, 첫 접속 시작부터).

```ts
export interface CheckinOptions { days: number; seed: number; sessionsPerDay?: readonly number[]; sessionMin?: number; firstSessionMin?: number }
export interface CheckinResult { firstSongSec: number | null; albumSec: number[]; endingSec: number | null; state: GameState; log: string[] }
export function runCheckin(opt: CheckinOptions): CheckinResult;
```

**checkin.test.ts**: `runCheckin({ days: 16, seed: 1 })` 한 번 돌리고 결과를 `console.log`로 표(첫 곡 분, 앨범별 일, 엔딩 일)로 찍는다. 단언(계획 4 Task 5가 맞춘 뒤 통과해야 함):
- 첫 곡 70~100분(계획 1 기준과 같음)
- 첫 앨범 3~4일(72~96시간)
- 엔딩 7~14일
- 실행 시간 60초 이내(vitest timeout 120초)

이 작업에서는 단언이 실패해도 된다 — 숫자 맞추기는 Task 5. 대신 이 작업의 커밋에서는 단언을 `it.skip`이 아니라 그대로 두고, 실패하는 상태로 커밋하지 않도록 Task 5와 같이 끝낸다(구현자는 Task 4·5를 한 흐름으로).

- [ ] (Task 5와 함께) Commit `feat(sim): 틈틈이 확인형 시뮬레이터`

---

### Task 5: 밸런스 맞추기

**Files:** Modify `src/content/balance.ts`, `tree.ts`, `pedals.ts`(효과 계수), 필요하면 `genreRules.ts`의 배율, `docs/decisions.md`, `docs/HANDOFF.md`

- 목표: Task 4의 단언 셋을 seed 1·2·3 모두에서 만족(테스트는 seed 1만 돌려도 되지만 맞출 때는 셋 다 확인).
- 바꿔도 되는 손잡이(이 순서로 먼저 본다): `SONG_GOAL_GROWTH`, `ALBUM_GOAL_GROWTH`, 트리 노드 cost·배율, 페달 계수(0.5L 등)·baseCost, `FANS_GENRE_BONUS`, `ALBUM_SONGS_REQUIRED`(10에서 8~12 범위만), 장르 goalMult·pointMult(설계서 표의 순서·크기 관계는 유지: 뒤 장르일수록 목표·포인트 둘 다 큼).
- 바꾸지 않는 것: 계획 1의 첫 곡 숫자(첫 곡 86분 유지), 악기 표, 업그레이드 표, 패드 규칙.
- 결과를 decisions.md에 한 줄씩(바꾼 값: 이전 → 이후, 이유), HANDOFF에 "시뮬레이터 결과: 첫 곡 N분 · 첫 앨범 N일 · 엔딩 N일(seed 1·2·3)".
- `npm run sim`(첫 곡)과 `npm run sim:week`가 둘 다 통과.

- [ ] Commit `balance: 첫 앨범 3~4일·엔딩 1~2주에 맞춤`

---

### Task 6: 문서

- HANDOFF: 계획 4 완료, v1 기능 완성, 사용자가 할 일(청취·플레이 후 조정, GitHub 저장소 만들기 → 배포 순서), 테스트 수.
- decisions.md: 사운드폰트 12 MB / 다섯 장르 음악 값은 Claude가 정한 첫 값(청취 후 조정) / 시뮬레이터 플레이어 가정(하루 5번 × 10분, 첫 접속 2시간, 정박률 0.7).
- CLAUDE.md: `npm run sim:week`.
- 루트 README는 이 저장소 밖이므로 건드리지 않는다.

- [ ] Commit `docs: 계획 4 인수인계·결정 기록`
