# Band Master 계획 3 — 진행 시스템 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 설계서 1.4~1.8 전부: 장르 규칙과 선곡, 작곡 트리, 앨범 발매와 이펙터 페달, 마일스톤 해금, 매니저(자동 구매)·자동 업그레이드·자동 곡 완성, 루퍼 페달, 오프라인 한도, 완성한 곡 기록, 엔딩. 프레스티지는 "층" 데이터 구조로.

**Architecture:** 게임 로직은 계속 `src/core`의 순수 함수(상태 → 상태). 표는 `src/content`. 새 시스템은 모두 `effects(s)`로 모여 생산·패드·가격·오프라인이 한곳에서 읽는다. 프레스티지 층(`core/prestige.ts`)은 조건·보상·초기화 범위를 가진 데이터이고, 곡 완성·앨범 발매는 그 층 두 개다. 자동화(매니저·자동 업그레이드·자동 곡 완성)는 `tick` 안에서 돌아 오프라인에도 같다. 루퍼는 박자 격자가 필요하므로 Game이 박 번호를 넘겨 core 함수를 부른다.

**Tech Stack:** 기존 그대로.

**설계서:** `docs/superpowers/specs/2026-12-08-band-master-design.md` 1.4~1.8, 2장, 7장 "v1에서 미리 준비해 둘 것"

**작성 방식:** 계획 2와 같다. 각 작업에 타입·시그니처·규칙·데이터 표·핵심 테스트. 나열한 테스트 항목은 모두 테스트로 만든다. 표의 숫자는 **첫 값**이고 계획 4의 시뮬레이터로 조정한다(결정 기록).

**펑크·메탈·재즈 음악은 계획 4.** 이 계획에서 세 장르는 규칙(해금·배율)만 있고, 소리는 락으로 대신 낸다(`jamSpec`의 대체 규칙).

---

## 파일 지도

```
src/content/
├─ genreRules.ts     장르 5개 규칙: 해금·곡 목표 배율·포인트 배율·강해지는 악기
├─ balance.ts        곡 목표 증가율 등 진행 숫자
├─ tree.ts           작곡 트리 노드 표
├─ pedals.ts         이펙터 페달 표
└─ milestones.ts     곡·앨범 마일스톤 → 해금 기능
src/core/
├─ state.ts          (수정) 새 칸들
├─ unlocks.ts        해금 판정, 새로 열린 것 비교
├─ effects.ts        (수정) 트리·페달·장르를 합침
├─ production.ts / buy.ts / tap.ts  (수정) 전체 배율·가격 배율·패드 배율
├─ prestige.ts       층 구조 + 곡 층·앨범 층
├─ song.ts           (수정) 목표·포인트·곡 기록 → prestige를 씀
├─ album.ts          팬·앨범 발매
├─ tree.ts / pedals.ts  사기·장착
├─ automation.ts     매니저·자동 업그레이드·자동 곡 완성
├─ looper.ts         루퍼 녹음·재생 획득
└─ tick.ts           (수정) 생산 → 자동화
src/save/serialize.ts, offline.ts  (수정)
src/audio/jam/spec.ts               (수정) 상태의 장르·숙련도
src/ui/  game.ts(동작·이벤트), TopBar, SongPanel, BeatPad(루퍼), 새 탭 CompositionTab·SelectionTab·AlbumTab, InstrumentList(매니저), Notices(해금 알림), EndingModal, DevPanel
```

---

### Task 1: 진행 표(content)

**Files:** Create `src/content/genreRules.ts`, `balance.ts`, `tree.ts`, `pedals.ts`, `milestones.ts` + `src/content/progression.test.ts`

**genreRules.ts**

```ts
import type { InstrumentId } from './instruments';
export type GameGenreId = 'rock' | 'blues' | 'funk' | 'metal' | 'jazz';
export const GAME_GENRE_IDS: readonly GameGenreId[] = ['rock', 'blues', 'funk', 'metal', 'jazz'];
export interface GenreRule {
  id: GameGenreId;
  name: string;
  unlock: { songs?: number; albums?: number };   // 없으면 처음부터
  goalMult: number;
  pointMult: number;
  boosts: Partial<Record<InstrumentId, number>>;
  /** 화면 설명 한 줄 */
  feel: string;
}
export const GENRE_RULES: Record<GameGenreId, GenreRule>;
```

| id | name | unlock | goalMult | pointMult | boosts | feel |
|---|---|---|---|---|---|---|
| rock | 락 | — | 1 | 1 | — | 파워코드, 8비트 |
| blues | 블루스 | songs 1 | 3 | 1.3 | lead 3 | 12마디, 7th, 셔플 |
| funk | 펑크 | albums 1 | 10 | 1.6 | bass 3, rhythm 3 | 16비트, 9th, 한 코드 그루브 |
| metal | 메탈 | albums 2 | 30 | 2 | drums 4, rhythm 4 | 마이너·반음 진행, 팜뮤트 리프 |
| jazz | 재즈 | albums 3 | 100 | 2.5 | keys 4, bass 4 | ii–V–I, 텐션 코드, 스윙, 워킹베이스 |

**balance.ts** (모두 첫 값)

```ts
/** 곡 목표 = FIRST_SONG_GOAL × SONG_GOAL_GROWTH^(이번 앨범 곡 수) × ALBUM_GOAL_GROWTH^(발매 앨범 수) × 장르 goalMult */
export const SONG_GOAL_GROWTH = 2;
export const ALBUM_GOAL_GROWTH = 10;
export const ALBUM_SONGS_REQUIRED = 10;
export const FANS_GENRE_BONUS = 0.2;
export const HISTORY_MAX = 500;
/** 매니저가 한 tick에 사는 최대 개수 */
export const MANAGER_MAX_BUYS_PER_TICK = 200;
export const LOOPER_BASE_EFF = 0.5;
```

**tree.ts** — 작곡 포인트로 사는 노드. `requires`는 먼저 사야 하는 노드.

```ts
export type TreeEffect =
  | { kind: 'globalMult'; mult: number }
  | { kind: 'padMult'; mult: number }
  | { kind: 'offlineCapHours'; hours: number }      // 한도를 이 값으로(가장 큰 것)
  | { kind: 'startNotes'; notes: number }           // 곡 시작 음표(가장 큰 것)
  | { kind: 'priceMult'; mult: number }             // 곱해서 누적
  | { kind: 'looperEff'; eff: number };             // 루퍼 효율을 이 값으로(가장 큰 것)
export interface TreeNode { id: string; name: string; desc: string; cost: number; requires?: string; effect: TreeEffect }
export const TREE: readonly TreeNode[];
export function treeNode(id: string): TreeNode | undefined;
```

| id | name | cost | requires | effect | desc |
|---|---|---|---|---|---|
| t-mult1 | 첫 데모 | 1 | — | globalMult 1.5 | 모든 생산 ×1.5 |
| t-pad1 | 박자 감각 | 1 | — | padMult 2 | 패드 획득 ×2 |
| t-offline1 | 연습실 열쇠 | 2 | — | offlineCapHours 2 | 오프라인 한도 2시간 |
| t-start1 | 선급금 | 2 | t-mult1 | startNotes 100 | 곡 시작 때 100 ♪ |
| t-mult2 | 편곡 공부 | 3 | t-mult1 | globalMult 2 | 모든 생산 ×2 |
| t-discount1 | 중고 악기점 | 3 | t-start1 | priceMult 0.9 | 악기 가격 ×0.9 |
| t-looper1 | 루퍼 연습 | 4 | t-pad1 | looperEff 0.75 | 루퍼 효율 75% |
| t-offline2 | 합숙 | 5 | t-offline1 | offlineCapHours 4 | 오프라인 한도 4시간 |
| t-mult3 | 녹음실 | 8 | t-mult2 | globalMult 2 | 모든 생산 ×2 |
| t-start2 | 투자 유치 | 8 | t-start1 | startNotes 100000 | 곡 시작 때 100,000 ♪ |
| t-pad2 | 그루브 머신 | 10 | t-pad1 | padMult 3 | 패드 획득 ×3 |
| t-discount2 | 협찬 | 12 | t-discount1 | priceMult 0.85 | 악기 가격 ×0.85 |
| t-offline3 | 투어 버스 | 15 | t-offline2 | offlineCapHours 8 | 오프라인 한도 8시간 |
| t-looper2 | 완벽한 루프 | 20 | t-looper1 | looperEff 1 | 루퍼 효율 100% |
| t-mult4 | 프로듀서 | 30 | t-mult3 | globalMult 3 | 모든 생산 ×3 |
| t-offline4 | 전속 계약 | 40 | t-offline3 | offlineCapHours 12 | 오프라인 한도 12시간 |

**pedals.ts**

```ts
export type PedalId = 'overdrive' | 'compressor' | 'delay' | 'chorus' | 'reverb';
export const PEDAL_IDS: readonly PedalId[];
export interface PedalDef { id: PedalId; name: string; desc: (level: number) => string; baseCost: number }
export const PEDALS: Record<PedalId, PedalDef>;
/** 다음 레벨 가격(팬) = baseCost × 2^level */
export function pedalCost(id: PedalId, level: number): number;
export const PEDAL_MAX_LEVEL = 10;
```
효과(장착했을 때만, L = 레벨): overdrive 리드·리듬 ×(1+0.5L) · compressor 패드 ×(1+0.5L) · delay 루퍼 효율 +0.1L · chorus 키보드·베이스 ×(1+0.5L) · reverb 오프라인 한도 +1시간×L. baseCost 모두 1. 이름: 오버드라이브·컴프레서·딜레이·코러스·리버브.

**milestones.ts**

```ts
export type FeatureId =
  | 'selection' | 'looper' | 'managerRhythm' | 'managerHarmony' | 'managerLead' | 'autoUpgrades'
  | 'albumTab' | 'autoComplete' | 'pedalSlot1' | 'pedalSlot2' | 'pedalSlot3' | 'ending';
export interface Milestone { by: 'songs' | 'albums'; at: number; features: readonly FeatureId[]; text: string }
export const MILESTONES: readonly Milestone[];
/** 매니저 → 맡은 악기 */
export const MANAGER_INSTRUMENTS: Record<'managerRhythm' | 'managerHarmony' | 'managerLead', readonly InstrumentId[]>;
```

| by | at | features | text(알림) |
|---|---|---|---|
| songs | 1 | selection | 선곡이 열렸습니다 — 블루스를 고를 수 있어요 |
| songs | 3 | looper | 루퍼 페달: 친 마디를 녹음해 반복합니다 |
| songs | 5 | managerRhythm | 매니저: 드럼·베이스를 자동으로 삽니다 |
| songs | 7 | managerHarmony | 매니저: 리듬기타·키보드를 자동으로 삽니다 |
| songs | 9 | managerLead, autoUpgrades | 매니저: 리드기타와 업그레이드를 자동으로 삽니다 |
| songs | 10 | albumTab | 앨범 탭이 열렸습니다 |
| albums | 1 | autoComplete, pedalSlot1 | 펑크·페달 슬롯 1·자동 곡 완성이 열렸습니다 |
| albums | 2 | pedalSlot2 | 메탈·페달 슬롯 2가 열렸습니다 |
| albums | 3 | pedalSlot3 | 재즈·페달 슬롯 3이 열렸습니다 |
| albums | 5 | ending | v1 엔딩! |

MANAGER_INSTRUMENTS: managerRhythm [drums, bass], managerHarmony [rhythm, keys], managerLead [lead].

**progression.test.ts**: 트리 노드 id 중복 없음, requires는 있는 노드이고 그 노드보다 표에서 앞에 있음, cost > 0 / 장르 5개 모두 규칙 있고 rock은 unlock 없음 / 마일스톤 at 오름차순(by별), 모든 FeatureId가 정확히 한 번 나옴 / pedalCost('delay', 0) === 1, pedalCost('delay', 3) === 8.

- [ ] 테스트 → 구현 → 통과 → Commit `feat(content): 진행 표(장르 규칙·작곡 트리·페달·마일스톤)`

---

### Task 2: 상태와 저장

**Files:** Modify `src/core/state.ts`, `src/save/serialize.ts`, 테스트

**GameState에 더할 칸**

```ts
export interface AlbumProgress {
  /** 이번 앨범 기간에 완성한 곡 수 */
  songs: number;
  /** 이번 앨범 기간 받은 작곡 포인트 합 */
  pointsEarned: Decimal;
  /** 이번 앨범에 쓴 장르(중복 없음) */
  genresUsed: readonly GameGenreId[];
}
export interface SongRecord {
  index: number; genre: GameGenreId; keyPc: number; progressionId: string;
  bpm: number; meter: number; points: number; completedAt: number;  // 벽시계 ms
}
export interface LooperState {
  /** 지금 녹음 중인 마디 번호(없으면 NEVER) */
  bar: number;
  /** 그 마디에서 센 클릭의 배율들 */
  taking: readonly number[];
  /** 반복 중인 녹음(배율들) */
  loop: readonly number[];
}
// GameState 추가:
fans: Decimal;
tree: readonly string[];
pedals: Record<PedalId, number>;        // 레벨
equipped: readonly PedalId[];           // 장착(슬롯 수까지)
albumsReleased: number;
album: AlbumProgress;
/** 지금 곡의 장르 */
genre: GameGenreId;
/** 다음 곡 장르(선곡 탭에서 고름) */
nextGenre: GameGenreId;
mastery: Record<GameGenreId, number>;   // 장르별 완성 곡 수
managers: Record<'managerRhythm' | 'managerHarmony' | 'managerLead' | 'autoUpgrades', boolean>; // 켜짐(해금은 따로)
autoComplete: { enabled: boolean; minPoints: number };
looper: LooperState;
history: readonly SongRecord[];
endingSeen: boolean;
```

- 초깃값: fans 0, tree [], pedals 모두 0, equipped [], albumsReleased 0, album {0, D(0), []}, genre 'rock', nextGenre 'rock', mastery 모두 0, managers 모두 true(해금되면 바로 동작), autoComplete {enabled: false, minPoints: 1}, looper {bar: NEVER, taking: [], loop: []}, history [], endingSeen false.
- 세이브: 버전은 1 그대로(빠진 칸은 초깃값 — 지금까지의 규칙). `fromJSON`은 칸마다 검증: 모르는 장르·페달·노드 id는 버림(트리는 업그레이드처럼 모르는 id를 **남김** — 결정 기록 6과 같은 이유), equipped는 PedalId만·중복 제거, history는 항목 검증 실패 시 그 항목만 버림, looper는 늘 초깃값(패드처럼 박자 기준점에 묶임).
- `isStateFinite`: fans·album.pointsEarned 유한·0 이상, albumsReleased·album.songs·mastery 값·pedals 값이 0 이상 정수, autoComplete.minPoints 1 이상 정수.
- 테스트: 옛 세이브(새 칸 없음)를 읽으면 모두 초깃값 / 왕복(toJSON→fromJSON)이 새 칸을 모두 보존(Decimal 포함) / 모르는 장르 'polka'는 genre를 'rock'으로, mastery의 모르는 키는 버림 / 모르는 트리 id 보존 / equipped의 'fuzz'는 버림 / looper는 세이브에 있어도 초깃값 / isStateFinite 실패 사례 3개.

- [ ] Commit `feat(core): 진행 시스템 상태와 저장`

---

### Task 3: 해금과 효과 합치기

**Files:** Create `src/core/unlocks.ts` + test; Modify `src/core/effects.ts`, `production.ts`, `buy.ts`, `tap.ts`, `src/save/offline.ts` + 테스트

**unlocks.ts**

```ts
export function unlockedFeatures(s: GameState): ReadonlySet<FeatureId>;  // songsCompleted·albumsReleased로
export function isUnlocked(s: GameState, f: FeatureId): boolean;
export function isGenreUnlocked(s: GameState, g: GameGenreId): boolean;
export function unlockedGenres(s: GameState): GameGenreId[];            // GAME_GENRE_IDS 순서
export function pedalSlots(s: GameState): number;                        // 0~3
/** 전과 후를 비교해 새로 닿은 마일스톤(알림용) */
export function newMilestones(before: GameState, after: GameState): Milestone[];
```

**effects.ts** — `Effects`에 더함:

```ts
globalMult: number;        // 트리 globalMult 곱
padMult: number;           // 트리 padMult 곱 × 컴프레서
priceMult: number;         // 트리 priceMult 곱
offlineCapSec: number;     // max(1, 트리 offlineCapHours 최대) × 3600 + 리버브 L × 3600
looperEff: number;         // max(LOOPER_BASE_EFF, 트리 looperEff 최대) + 딜레이 0.1L
startNotes: number;        // 트리 startNotes 최대(없으면 0)
```
`instrumentMult`에는 지금 장르의 boosts와 장착한 오버드라이브·코러스를 곱한다. 페달은 `equipped`에 있고 슬롯 안(앞에서부터 `pedalSlots(s)`개)에 있는 것만.

- `production.ts`: 악기 생산 × `fx.globalMult`.
- `buy.ts`: `instrumentCost`에 × `fx.priceMult`(Decimal로).
- `tap.ts`: `tapBaseGain`에 × `fx.padMult`.
- `offline.ts`: `offlineCapSec(s)`가 `effects(s).offlineCapSec`.

**테스트**
- unlocks: 곡 0 → 빈 집합, 장르 [rock] / 곡 1 → selection, [rock, blues] / 곡 9 → managerLead·autoUpgrades 포함 / 앨범 1 → funk 열림·슬롯 1 / 앨범 3 → 슬롯 3, jazz / newMilestones(곡 4 → 곡 5)는 managerRhythm 하나.
- effects: 트리 t-mult1·t-mult2 → globalMult 3 / t-offline2·t-offline1 → 4시간, 리버브 2레벨 장착 → +2시간 / 리버브 레벨이 있어도 장착 안 하면 효과 없음 / 슬롯 1인데 2개 장착 → 앞의 1개만 / 장르 blues → lead instrumentMult 3배 / t-looper1 + 딜레이 1레벨 장착 → 0.85.
- production·buy·tap: globalMult 2면 totalRate 2배 / priceMult 0.9면 가격 0.9배 / padMult 2면 tapBaseGain 2배.
- 기존 테스트(첫 곡 시뮬레이터 포함)는 그대로 통과(새 칸이 초깃값이면 효과 없음).

- [ ] Commit `feat(core): 해금 판정과 트리·페달·장르 효과`

---

### Task 4: 프레스티지 층, 곡 완성, 앨범 발매

**Files:** Create `src/core/prestige.ts`, `src/core/album.ts` + tests; Modify `src/core/song.ts`, `song.test.ts`, `src/ui/game.ts`(호출부만)

**prestige.ts** — 층 = 데이터. v2의 월드 투어·도전 곡이 이 구조에 붙는다.

```ts
export type ResetKey = 'run' | 'composition' | 'album';
/** run = 음표·이번 곡 번 음표·악기·업그레이드·패드·루퍼 / composition = 작곡 포인트·트리 / album = 이번 앨범 진행 */
export function resetScope(s: GameState, keys: readonly ResetKey[]): GameState;
export interface PrestigeLayer<R> {
  id: 'song' | 'album';
  name: string;
  can(s: GameState): boolean;
  reward(s: GameState): R;
  /** 보상 지급 + 초기화 + 층 고유 기록. 할 수 없으면 s 그대로 */
  apply(s: GameState, nowWall: number): GameState;
  resets: readonly ResetKey[];
}
```
- `resetScope`의 'run'은 notes를 `effects(s).startNotes`가 아니라 0으로 둔다(시작 음표는 층의 apply가 초기화 **뒤** 상태로 계산해 넣는다 — composition까지 지우는 앨범은 트리가 없어져 시작 음표도 0).

**song.ts** (곡 층, resets ['run'])

```ts
export function songGoal(s: GameState): Decimal;   // balance.ts 공식, 장르 = s.genre
export function canCompleteSong(s: GameState): boolean;
export function songPoints(s: GameState): Decimal; // max(1, floor(√(songEarned/goal) × pointMult))
export function songMusicOf(s: GameState): SongMusic; // songMusic(index, 음악 장르, mastery[장르]) — 음악 장르 = GENRES에 있으면 그 장르, 없으면 'rock'
export const SONG_LAYER: PrestigeLayer<Decimal>;
export function completeSong(s: GameState, nowWall: number): GameState; // SONG_LAYER.apply
```
apply 순서: (1) 기록 `SongRecord`(지금 곡의 index·genre·songMusicOf의 keyPc·progression.id·bpm·meter·points·nowWall) — history 끝에 붙이고 HISTORY_MAX 넘으면 앞에서 버림 (2) compositionPoints += 포인트, album.songs += 1, album.pointsEarned += 포인트, album.genresUsed에 genre(없으면) (3) songsCompleted += 1, mastery[genre] += 1 (4) resetScope(['run']) (5) 새 곡: index + 1, genre = 열린 장르면 nextGenre, 아니면 'rock'; bpm = songBpm(index), meter 4 (6) notes = effects(새 상태).startNotes.

**album.ts** (앨범 층, resets ['run', 'composition', 'album'])

```ts
export function canReleaseAlbum(s: GameState): boolean;   // isUnlocked(albumTab) && album.songs >= ALBUM_SONGS_REQUIRED
export function albumFans(s: GameState): Decimal;          // max(1, floor(√pointsEarned × (1 + 0.2 × genresUsed.length)))
export const ALBUM_LAYER: PrestigeLayer<Decimal>;
export function releaseAlbum(s: GameState, nowWall: number): GameState;
```
apply: fans += albumFans, albumsReleased += 1, resetScope(['run','composition','album']), 새 곡 시작(곡 층 (5)와 같은 규칙, index는 이어서 +1), notes = startNotes(트리가 지워져 보통 0). 곡 기록은 남기지 않는다.

**테스트**
```ts
// src/core/prestige.test.ts (핵심)
import { describe, expect, it } from 'vitest';
import { D } from './num';
import { initialState } from './state';
import { completeSong, songGoal, songPoints } from './song';
import { albumFans, canReleaseAlbum, releaseAlbum } from './album';

const NOW = 1_700_000_000_000;
function ready(extra: Partial<ReturnType<typeof initialState>> = {}) {
  const s = { ...initialState(), ...extra };
  return { ...s, songEarned: songGoal(s).mul(16), notes: D(5) };
}

describe('곡 층', () => {
  it('첫 곡 목표는 계획 1과 같다(락, 앨범 0, 곡 0)', () => {
    expect(songGoal(initialState()).toNumber()).toBe(1e10);
  });
  it('블루스는 목표 ×3, 포인트 ×1.3', () => {
    const s = { ...initialState(), genre: 'blues' as const };
    expect(songGoal(s).toNumber()).toBe(3e10);
    expect(songPoints({ ...s, songEarned: songGoal(s).mul(16) }).toNumber()).toBe(5); // floor(4 × 1.3)
  });
  it('이번 앨범 곡 수만큼 목표가 2배씩', () => {
    const s = { ...initialState(), album: { songs: 3, pointsEarned: D(0), genresUsed: [] } };
    expect(songGoal(s).toNumber()).toBe(8e10);
  });
  it('완성: 포인트·앨범 진행·숙련도·기록·새 곡 장르', () => {
    const s = completeSong({ ...ready(), songsCompleted: 1, nextGenre: 'blues' }, NOW);
    expect(s.compositionPoints.toNumber()).toBe(4);
    expect(s.album.songs).toBe(1);
    expect(s.album.pointsEarned.toNumber()).toBe(4);
    expect(s.album.genresUsed).toEqual(['rock']);
    expect(s.mastery.rock).toBe(1);
    expect(s.history).toHaveLength(1);
    expect(s.history[0]).toMatchObject({ index: 0, genre: 'rock', points: 4, completedAt: NOW });
    expect(s.genre).toBe('blues'); // 곡 2개째 완성 → 선곡 열림
    expect(s.song.index).toBe(1);
    expect(s.notes.toNumber()).toBe(0);
  });
  it('안 열린 장르를 골라 두었으면 락', () => {
    const s = completeSong({ ...ready(), nextGenre: 'jazz' }, NOW);
    expect(s.genre).toBe('rock');
  });
  it('트리 시작 음표', () => {
    const s = completeSong({ ...ready(), tree: ['t-mult1', 't-start1'] }, NOW);
    expect(s.notes.toNumber()).toBe(100);
  });
  it('조건이 안 되면 그대로', () => {
    const s = initialState();
    expect(completeSong(s, NOW)).toBe(s);
  });
});

describe('앨범 층', () => {
  const albumReady = () => ({
    ...initialState(),
    songsCompleted: 10,
    compositionPoints: D(30),
    tree: ['t-mult1'],
    album: { songs: 10, pointsEarned: D(36), genresUsed: ['rock', 'blues'] as const },
    pedals: { overdrive: 2, compressor: 0, delay: 0, chorus: 0, reverb: 0 },
  });
  it('팬 = floor(√36 × 1.4) = 8', () => {
    expect(albumFans(albumReady()).toNumber()).toBe(8);
  });
  it('조건: 앨범 탭 해금 + 이번 앨범 10곡', () => {
    expect(canReleaseAlbum(albumReady())).toBe(true);
    expect(canReleaseAlbum({ ...albumReady(), album: { songs: 9, pointsEarned: D(1), genresUsed: [] } })).toBe(false);
  });
  it('발매: 팬·앨범 수, 작곡 포인트·트리·앨범 진행 초기화, 페달·숙련도·기록 유지', () => {
    const before = { ...albumReady(), mastery: { rock: 6, blues: 4, funk: 0, metal: 0, jazz: 0 } };
    const s = releaseAlbum(before, NOW);
    expect(s.fans.toNumber()).toBe(8);
    expect(s.albumsReleased).toBe(1);
    expect(s.compositionPoints.toNumber()).toBe(0);
    expect(s.tree).toEqual([]);
    expect(s.album.songs).toBe(0);
    expect(s.pedals.overdrive).toBe(2);
    expect(s.mastery.rock).toBe(6);
    expect(s.songsCompleted).toBe(10);
  });
});
```
- Game의 `completeSong` 동작은 `completeSong(state, wallNow())`로 바꾼다(기존 game 테스트 통과). 앨범 동작은 Task 8.

- [ ] Commit `feat(core): 프레스티지 층 구조, 곡 완성 확장, 앨범 발매`

---

### Task 5: 작곡 트리와 페달 사기·장착

**Files:** Create `src/core/tree.ts`, `src/core/pedals.ts` + tests

```ts
// tree.ts
export function canBuyNode(s: GameState, id: string): boolean;  // 노드 있음, 안 샀음, requires 샀음, 포인트 충분
export function buyNode(s: GameState, id: string): GameState;   // 포인트 차감, tree에 추가(못 사면 s 그대로)
export function nodeState(s: GameState, id: string): 'owned' | 'available' | 'locked';  // locked = requires 미보유
// pedals.ts
export function canBuyPedal(s: GameState, id: PedalId): boolean;  // isUnlocked(pedalSlot1), 레벨 < MAX, 팬 충분
export function buyPedal(s: GameState, id: PedalId): GameState;
export function equipPedal(s: GameState, id: PedalId): GameState; // 레벨 ≥ 1, 안 낀 것, 빈 슬롯이 있을 때만
export function unequipPedal(s: GameState, id: PedalId): GameState;
```
테스트: requires 없는 노드 사기 / requires 미보유면 못 삼 / 포인트 부족 / 두 번 못 삼 / 페달 해금 전 못 삼 / 레벨 0→1 비용 1, 1→2 비용 2 / 슬롯이 꽉 차면 장착 안 됨 / 레벨 0이면 장착 안 됨 / 해제 후 다른 것 장착.

- [ ] Commit `feat(core): 작곡 트리·이펙터 페달 사기와 장착`

---

### Task 6: 자동화 — 매니저·자동 업그레이드·자동 곡 완성

**Files:** Create `src/core/automation.ts` + test; Modify `src/core/tick.ts`, `tick.test.ts`, `src/save/offline.ts` 테스트

```ts
/** 켜져 있고 해금된 매니저가 맡은 악기를, 살 수 있는 것 중 가장 싼 것부터 반복해서 산다(최대 MANAGER_MAX_BUYS_PER_TICK) */
export function runManagers(s: GameState): GameState;
/** autoUpgrades가 해금·켜짐이면 살 수 있는 업그레이드를 싼 것부터 모두 */
export function runAutoUpgrades(s: GameState): GameState;
/** autoComplete 해금·켜짐이고 canCompleteSong && songPoints ≥ minPoints면 곡 완성 */
export function runAutoComplete(s: GameState, nowWall: number): GameState;
```
- 악기는 `isInstrumentVisible`인 것만. 같은 값이면 INSTRUMENT_IDS 순서.
- `tick(s, dtSec, nowWall?: number)`: 생산 → runManagers → runAutoUpgrades → (nowWall이 있으면) runAutoComplete. 기존 호출은 nowWall 없이도 동작(자동 완성만 안 함).
- `applyOffline(s, sec, nowWall)`: 나눈 tick마다 nowWall을 넘긴다(완성 시각은 다시 연 시각으로 — 단순하게). Game의 오프라인·잠자기 경로도 넘긴다.
- Game: step에서 tick 뒤 `song.index`가 바뀌었으면 `setBeatOrigin`과 'songComplete' 이벤트(수동 완성과 같은 처리). 오프라인으로 바뀐 경우도 같다.

테스트: 매니저 해금 전엔 안 삼 / 해금·켜짐이면 가장 싼 드럼·베이스를 돈이 허락하는 만큼(정확한 개수를 계산해 단언) / 꺼 두면 안 삼 / managerRhythm만 해금이면 리듬기타는 안 삼 / 최대 개수 상한 / 자동 업그레이드는 requires를 만족하는 것만 / 자동 완성: 해금 전·꺼짐·포인트 부족이면 안 함, 조건 맞으면 함 / applyOffline 1시간에 매니저가 사서 매니저 없을 때보다 더 번다.

- [ ] Commit `feat(core): 매니저·자동 업그레이드·자동 곡 완성`

---

### Task 7: 루퍼 페달

**Files:** Create `src/core/looper.ts` + test; Modify `src/ui/game.ts`, `game.test.ts`

```ts
/** 센 클릭 하나를 녹음한다(박 번호 → 마디 번호 = floor(beat / meter)). 새 마디면 이전 마디(taking)가 비어 있지 않을 때 loop로 올린다 */
export function recordTap(s: GameState, beat: number, mult: number): GameState;
/** 지금 마디 번호가 녹음 중인 마디보다 크면 taking을 loop로 올리고 비운다 */
export function rollLooper(s: GameState, currentBar: number): GameState;
/** 루퍼가 seconds 동안 버는 음표: tapBaseGain × Σloop × looperEff × (seconds / 마디 길이 초) */
export function looperGain(s: GameState, seconds: number): Decimal;
```
- 해금(looper) 전에는 recordTap·rollLooper가 s를 그대로, looperGain은 0.
- 곡 완성·앨범 발매는 looper를 초기화(resetScope 'run').
- Game: 센 탭(counted)마다 `recordTap(state, 가장 가까운 박 번호, result.mult)`. tap 결과에 박 번호가 없으면 `nearestBeat`로 구한다. step(온라인 경로)마다 `rollLooper(state, 지금 마디)` 후 `addNotes(state, looperGain(state, realSec × speed))`. 오프라인·잠자기 경로에서는 루퍼 없음.
- 스냅숏에 `looperActive: boolean`(loop가 비어 있지 않음)과 `looperBeats: number`(loop 길이) — BeatPad 표시용.

테스트: 해금 전 무시 / 같은 마디 클릭 셋 → taking 3개, 다음 마디 첫 클릭에 loop = 그 셋 / rollLooper로도 올라감 / 빈 마디는 loop를 지우지 않음(마지막 녹음 유지) / looperGain = 정확한 값(120 BPM, 마디 2초, loop [2, 2.2], 효율 0.5, base 1 → 10초에 (4.2 × 0.5) × 5 = 10.5) / game: 해금된 상태에서 탭 → 다음 마디 step에서 음표가 루퍼만큼 늘어남.

- [ ] Commit `feat(core): 루퍼 페달`

---

### Task 8: Game 동작·이벤트, 잼 장르 연결

**Files:** Modify `src/ui/game.ts`, `game.test.ts`, `src/audio/jam/spec.ts`, `spec.test.ts`, `src/audio/controller.ts`(필요하면)

- 동작 추가: `{type:'chooseGenre', genre}`(nextGenre, 열린 장르만) / `{type:'buyNode', id}` / `{type:'buyPedal', id}` / `{type:'equipPedal', id}` / `{type:'unequipPedal', id}` / `{type:'toggleManager', id, on}` / `{type:'setAutoComplete', enabled, minPoints}` / `{type:'releaseAlbum'}` / `{type:'dismissEnding'}`(endingSeen = true) / 개발 도구 `{type:'devAdd', what: 'cp'|'fans'|'songs'|'albums', amount}`(songs·albums는 songsCompleted·albumsReleased를 더해 해금 확인용).
- 이벤트 추가: `{type:'milestone', milestone}` — 상태가 바뀔 때마다(동작·step·오프라인 모두) `newMilestones(before, after)`를 보내 한 번씩. `{type:'albumRelease'}`.
- releaseAlbum도 곡이 바뀌므로 setBeatOrigin + songComplete 이벤트(잼 정리).
- 스냅숏에 `pendingNotices: Milestone[]` — 새 마일스톤을 쌓고 `{type:'dismissNotice'}`로 앞에서 하나 지움(화면 알림용).
- `jamSpec(s, override)`: 장르 = override ?? s.genre, 음악 장르 = GENRES에 있으면 그것, 없으면 'rock'(계획 4 전까지 펑크·메탈·재즈는 락 소리). 숙련도 = s.mastery[게임 장르]. seed = hashSeed('jam', index, 음악 장르).
- 테스트: 각 동작이 core 함수대로 상태를 바꾼다(짧게 하나씩) / 곡 4 → 5가 되는 완성에서 milestone 이벤트 1번, pendingNotices에 쌓임 / 자동 완성(step)으로 곡이 바뀌면 beatOriginMs가 바뀌고 songComplete 이벤트 / jamSpec: genre 'funk' → spec.genre 'rock', mastery는 funk 값 / genre 'blues' + mastery.blues 6 → tier 6 진행이 나올 수 있음.

- [ ] Commit `feat(game): 진행 시스템 동작·이벤트, 잼 장르 연결`

---

### Task 9: 화면

**Files:** Create `src/ui/CompositionTab.tsx`, `SelectionTab.tsx`, `AlbumTab.tsx`, `EndingModal.tsx`; Modify `App.tsx`, `TopBar.tsx`, `SongPanel.tsx`, `BeatPad.tsx`, `InstrumentList.tsx`, `UpgradeList.tsx`(자동 표시), `Notices.tsx`, `DevPanel.tsx`, `App.test.tsx`

- **탭**: 악기 / 업그레이드 / 작곡(곡 1개 완성 뒤) / 선곡(selection) / 앨범(albumTab) / 설정. 안 열린 탭은 숨김.
- **TopBar**: 음표·초당 + 작곡 포인트(곡 1개 뒤) + 팬(앨범 1개 뒤).
- **SongPanel**: "곡 N · 장르 · 키 · BPM" 와 지금 진행(로마 숫자 → 코드 이름, `songMusicOf` + `parseNumeral`), 목표 진행 막대, 곡 완성 버튼 옆 "받을 작곡 포인트 +N", 선곡 열린 뒤에는 "다음 곡: [장르]"(선곡 탭으로 가는 링크 대신 같은 선택 상자).
- **작곡 탭**: 노드 목록(상태별: 산 것 ✓ / 살 수 있음(버튼, 비용) / 잠김(필요 노드 이름)). 포인트 표시.
- **선곡 탭**: 장르 카드 5개 — 열린 것은 고르기 버튼(지금 고른 것 표시), 목표·포인트 배율, 강해지는 악기, 숙련도(완성 곡 수, 다음 진행 단계까지 남은 곡: 1·3·6), 안 열린 것은 해금 조건만. 아래에 "완성한 곡" 기록(최근 20개: 곡 번호·장르·키·진행 id·BPM·포인트·날짜).
- **앨범 탭**: 이번 앨범 n/10곡, 쓴 장르, 받을 팬, 발매 버튼(확인 대화상자 "작곡 포인트와 트리가 초기화됩니다"). 페달 5개(레벨·다음 비용·사기·장착/해제), 슬롯 n개. 자동 곡 완성 설정(해금 뒤: 켜기 + 최소 포인트 숫자 입력).
- **악기 탭**: 매니저가 해금되면 맡은 악기 위에 "매니저 [켜짐/꺼짐]" 토글.
- **업그레이드 탭**: autoUpgrades 해금 뒤 "자동 구매 [켜짐/꺼짐]" 토글.
- **BeatPad**: 루퍼 해금 뒤 "루퍼 ●(n박 반복)" / "루퍼: 한 마디 쳐서 녹음".
- **Notices**: pendingNotices 맨 앞 것을 알림으로(닫기 → dismissNotice). 새 탭이 열린 마일스톤이면 그 탭 이름도.
- **EndingModal**: ending 해금 && !endingSeen이면 — "v1 엔딩: 앨범 5장 발매!", 지금까지 통계(완성 곡·앨범·게임 시간), "다음 업데이트 예고"(설계서 7장 로드맵 1~4번 이름), 계속하기 → dismissEnding.
- **DevPanel**: +작곡 포인트 10, +팬 10, +곡 수 1, +앨범 1 버튼.
- **App.test**: 곡 0이면 작곡·선곡·앨범 탭이 없다 / devAdd songs 1 → 선곡 탭이 보이고 알림이 뜬다 / 작곡 탭에서 노드를 사면 포인트가 준다 / 선곡에서 블루스를 고르면 nextGenre가 blues / 엔딩 모달 표시와 닫기.

- [ ] `npx vitest run`·`npm run build` 통과 → Commit `feat(ui): 작곡·선곡·앨범 탭, 매니저·루퍼 표시, 해금 알림, 엔딩`

---

### Task 10: 문서

- HANDOFF: 계획 3 완료 항목, 다음 할 일 1번 계획 4, 테스트 수.
- decisions.md(다음 빈 번호부터): 작곡 트리·페달·곡 목표 증가율 숫자는 첫 값(계획 4에서 시뮬레이터로) / 선곡은 "다음 곡 장르"를 미리 고르는 방식(자동 곡 완성·오프라인과 맞추려고) / 자동화는 tick 안에서 돌아 오프라인에도 동작(자동 곡 완성 포함) / 펑크·메탈·재즈는 계획 4 전까지 락 소리 / 루퍼는 마지막으로 친 마디를 계속 반복(안 치면 녹음 유지) / 트리의 모르는 노드 id는 세이브에 남김.
- CLAUDE.md 코드 지도에 새 파일.

- [ ] Commit `docs: 계획 3 인수인계·결정 기록`

---

## 자체 점검

- 1.4 곡 완성(포인트 공식·장르 배율·초기화 범위·작곡 트리) → Task 1·4·5 / 1.5 앨범·팬·페달·슬롯 → Task 1·4·5 / 1.6 마일스톤·매니저·루퍼·자동 곡 완성·자동 업그레이드 → Task 1·3·6·7 / 1.7 선곡·장르 배율·강해지는 악기·숙련도 → Task 1·3·4·8 / 1.8 오프라인 한도(트리·리버브)·매니저 오프라인 → Task 3·6 / 2장 화면 → Task 9 / 7장 층 구조·곡 기록 → Task 4
- 엔딩 화면·다음 업데이트 예고 → Task 9
- 계획 4로: 펑크·메탈·재즈 음악, 확인형(check-in) 시뮬레이터와 1~2주 밸런스 조정
