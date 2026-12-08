# Band Master 계획 2 — 배경 잼 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 산 악기가 실제로 들리는 배경 잼. 락·블루스 두 장르, 악기 보유 수에 따라 풍성해지는 패턴, 실제 악기 소리(SF2, 받는 동안은 신스), BGM처럼 오래 들어도 찌르지 않는 믹스, 패드 소리, 음소거·볼륨.

**Architecture:** 음악은 순수 함수로 만든다: `src/music`(음·스케일·코드) → `src/content/genres.ts`(장르 데이터) → `src/audio/jam`(패턴 데이터 → 마디마다 음 이벤트). 소리는 `src/audio/engine`(오디오 시계 ↔ 게임 박자 격자, 미리 예약하는 스케줄러, 믹서, 백엔드 두 개: WebAudio 신스 / SF2 워크릿). `src/audio/controller.ts`가 Game 스냅숏을 읽어 잼을 돌린다. 게임 로직(`core`)은 소리를 모른다.

**Tech Stack:** 기존 + spessasynth_core 4.4.15(SF2 재생, AudioWorklet). Tone.js는 쓰지 않는다(결정 기록 11).

**설계서:** `docs/superpowers/specs/2026-12-08-band-master-design.md` 3장, 7장 "v1에서 미리 준비해 둘 것"

**이 계획의 작성 방식:** 계획 1과 달리 모든 구현 코드를 다 싣지 않는다. 대신 각 작업에 **타입·함수 시그니처, 규칙, 데이터 표, 완성된 테스트**를 싣는다. 구현자는 테스트를 먼저 넣고, 규칙대로 구현해 통과시킨다. 시계·스케줄러처럼 틀리기 쉬운 곳은 코드를 싣는다. 테스트를 약하게 해서 통과시키지 않는다.

---

## 파일 지도

```
src/
├─ core/rng.ts                 (이동) mulberry32, hashSeed — sim/bot.ts에서 옮김
├─ core/state.ts               (수정) SongState.meter
├─ music/
│  ├─ pitch.ts                 음 이름 ↔ 피치 클래스, MIDI
│  ├─ scale.ts                 스케일 정의, 음역 안 스케일 음
│  └─ chord.ts                 로마 숫자 → 코드(근음·구성음·이름)
├─ content/genres.ts           장르 데이터(락·블루스): 템포·스윙·키·진행·형식·악기 프로그램
├─ audio/
│  ├─ jam/
│  │  ├─ types.ts              NoteEvent, Level, Part
│  │  ├─ patternFormat.ts      패턴 문자열 해석(드럼·베이스·컴핑·아르페지오)
│  │  ├─ lead.ts               리드 프레이즈 생성
│  │  ├─ patterns/rock.ts      락 패턴 표
│  │  ├─ patterns/blues.ts     블루스 패턴 표
│  │  ├─ patterns/index.ts     장르 → 패턴
│  │  ├─ spec.ts               jamSpec(상태) — 장르·키·진행·템포·악기별 단계
│  │  ├─ arrange.ts            형식(벌스·코러스·브레이크), renderBar
│  │  └─ bgm.ts                BGM 규칙: 세기 상한·휴머나이즈·스윙
│  ├─ engine/
│  │  ├─ clock.ts              오디오 시각 ↔ 게임 박자 격자
│  │  ├─ scheduler.ts          미리 예약(lookahead)
│  │  ├─ mixer.ts              파트 버스·로우패스·리버브·컴프레서·리미터·볼륨
│  │  ├─ synthBackend.ts       WebAudio 신스(받는 동안·실패 시)
│  │  ├─ gmQueue.ts            (이식) 워크릿 예약 큐
│  │  ├─ gmWorklet.ts          (이식) SF2 워크릿
│  │  ├─ gmBackend.ts          SF2 백엔드(메인 스레드)
│  │  └─ gmMap.ts              파트 → 출력·채널·프로그램, 사운드폰트 경로·크기 상한
│  ├─ settings.ts              음소거·볼륨 저장
│  └─ controller.ts            Game ↔ 잼 연결
├─ ui/                         (수정) BeatPad·SettingsPanel·TopBar·DevPanel·App, AudioContext
scripts/make-sf2.mjs           GeneralUser GS에서 필요한 악기만 잘라 SF2 만들기
public/soundfont/band-master.sf2, GeneralUser-GS-LICENSE.txt
docs/sound-credits.md
```

---

### Task 0: 계획 1 최종 검토 반영 (패드 규칙·입력 시각·작은 수정)

계획 1 최종 검토에서 나온 것. 잼과 같이 치는 패드를 이 위에 올리므로 먼저 한다.

**Files:** Modify `src/core/state.ts`, `src/core/tap.ts`, `src/core/beat.ts`, `src/save/serialize.ts`, `src/save/storage.ts`, `src/ui/game.ts`, `src/ui/BeatPad.tsx`, `src/ui/Notices.tsx`, `src/ui/GameContext.tsx`, `src/sim/bot.ts`, `src/content/songs.ts`(필요하면), `.github/workflows/deploy.yml`, `docs/HANDOFF.md`, 관련 테스트

**0-1. 패드 규칙 바꾸기(결정 기록 10)** — 지금은 박자 밖도 ×1이고 16분 칸마다 1회라, 아무렇게나 빠르게 연타(박당 4회)하면 박당 4.74를 벌어 박자 맞춰 치는 것(70% 정확, 1.96)보다 낫다.
- 새 규칙: **가장 가까운 박마다 1회만 센다.** 같은 박에 두 번째 누르기는 `counted: false`(16분 칸 규칙 대신).
- 박자 안: 지금과 같다(콤보 +1, 배율 `tapMultiplier`). 박자 밖: 배율 `OFF_BEAT_MULT = 0.25`, 콤보 0.
- `PadState.lastSlot` → `lastTapBeat`(초깃값은 `lastOnBeat`와 같은 NEVER). `slotIndex`는 더 안 쓰면 지운다.
- 패드 상태는 박자 기준점에 묶여 있어 세션을 넘으면 뜻이 없다: `fromJSON`은 pad를 늘 `initialPad()`로(옛 세이브의 lastSlot은 무시).
- 화면 문구: "박자 밖 ×1" → "박자 밖 ×0.25".
- 테스트(tap.test.ts에 추가·수정): 같은 가까운 박 안에서 16분 칸이 달라도 두 번째는 안 센다 / 박자 밖 획득 = 기본 획득 × 0.25, 콤보 0 / 연타 비교 — 120 BPM, 박당 4회를 무작위 위상(mulberry32 seed 고정)으로 400박 누른 합이, 같은 400박을 박마다 1회·70%는 박자 안(오차 ±40ms), 30%는 박자 밖(오차 150~250ms)으로 누른 합의 **60% 미만**.
- 시뮬레이터: `bot.ts`의 평균 패드 배율 가정(지금 2.6, 실제 측정 2.04)을 새 규칙에서 bot이 실제로 얻는 평균으로 바꾼다(한 번 돌려 측정한 값을 상수로, 주석에 측정법). `npm run sim` 첫 곡이 **70~100분** 밖이면 `FIRST_SONG_GOAL`을 1·2·3·5 × 10ⁿ 단계로 맞추고 `firstSong.test.ts` 범위·CLAUDE.md·HANDOFF 숫자를 같이 고친다.

**0-2. 입력 시각과 박자 기준점**
- `Game` 동작 `{ type: 'tap'; atMs?: number }`: atMs가 유한하고 `0 < atMs ≤ perfNow() + 50`이면 그것을, 아니면 `perfNow()`를 쓴다. 그 뒤 `- tapOffsetMs`(Game 옵션, 기본 0 — 나중에 지연 보정용 자리).
- `BeatPad`는 pointerdown·keydown·click 이벤트의 `e.timeStamp`를 atMs로 넘긴다(브라우저에서 performance.now 기준).
- `Game.setBeatOrigin(ms: number)`: 기준점을 바꾸고 pad를 `initialPad()`로. Task 1의 곡 완성 처리와 계획 3이 이것을 쓴다.
- 테스트(game.test.ts): atMs를 주면 그 시각으로 판정 / 미래 시각(perfNow + 1000)이면 무시하고 perfNow / setBeatOrigin 뒤 pad 초기화·스냅숏 beatOriginMs 바뀜.

**0-3. 작은 수정**
- `Notices.tsx`: 세이브 경고 닫기를 종류별로 — `const [dismissed, setDismissed] = useState<Snapshot['saveIssue']>(null)`, `saveIssue && saveIssue !== dismissed`일 때 보인다. 테스트: 'failed'를 닫은 뒤 'newer'가 되면 다시 보인다.
- `game.ts` importCode: 저장소가 'unavailable'이면 가져온 뒤에도 saveIssue를 'unavailable'로 둔다(지금은 비웠다가 "저장소가 가득 찼을 수 있음"이 뜸). 테스트 하나.
- `storage.ts`: `saveGame` 안에서 이전 세이브를 한 번만 해석해 `'ok' | 'newer' | 'broken' | 'none'`으로 분류.
- `BeatPad.tsx` BeatDots: `useGame()` 대신 Game 인스턴스만 주는 `useGameInstance()`(GameContext.tsx에 추가, 컨텍스트만 읽음)를 쓰고 rAF 안에서 `game.getSnapshot()`을 읽는다 — 50ms마다 다시 그리지 않게.
- 키보드 두 번 세기 확인: App.test.tsx에 `userEvent.keyboard(' ')`와 `userEvent.keyboard('{Enter}')`(패드에 포커스) 각각 **정확히 1회** 센다는 테스트(`@testing-library/user-event` 이미 있음). 실패하면 BeatPad를 고친다.
- 배경 탭: `Game.step`에서 지난 시간이 60초를 넘으면 한 번에 tick하지 말고 `applyOffline`(최대 1시간, 나눠서 tick)을 쓰고 오프라인 알림을 띄운다 — 탭을 닫았을 때와 같은 규칙. 테스트 하나(perfNow를 2시간 건너뛰면 획득이 1시간치, offline 스냅숏이 채워짐).
- `deploy.yml`: `cancel-in-progress: false`.
- `HANDOFF.md` 2절 배포 순서: ① `main`을 먼저 push해 기본 브랜치로 ② Settings → Pages → Source "GitHub Actions" ③ Actions에서 deploy 워크플로를 `Run workflow`로 다시 실행(첫 실행은 Pages가 꺼져 있어 실패할 수 있음).

- [ ] 0-1 테스트 먼저 → 구현 → sim 확인 → decisions.md에 10번 추가("패드는 가장 가까운 박마다 1회, 박자 밖 ×0.25 — 최종 검토: 연타가 박자 맞추기보다 유리했음", 첫 곡 시간이 바뀌었으면 그 숫자도) → Commit `fix(pad): 박마다 1회, 박자 밖 ×0.25 — 연타가 박자 맞추기보다 유리하던 문제`
- [ ] 0-2 → Commit `feat(game): 입력 이벤트 시각으로 판정, 박자 기준점 다시 잡기`
- [ ] 0-3 → `npx vitest run`·`npm run build` 통과 → Commit `fix: 계획 1 최종 검토의 작은 문제들`

---

### Task 1: 공용 난수, 박자표, 곡 완성 때 박자 기준점

**Files:**
- Create: `src/core/rng.ts`, `src/core/rng.test.ts`
- Modify: `src/sim/bot.ts`(mulberry32를 rng.ts에서 import, 자기 정의 삭제), `src/core/state.ts`, `src/save/serialize.ts`, `src/core/song.ts`, `src/ui/game.ts`, 관련 테스트

**규칙**
- `rng.ts`: `mulberry32(seed: number): () => number`(bot.ts의 것 그대로), `hashSeed(...parts: (number | string)[]): number` — 문자열·숫자를 FNV-1a 32비트로 섞은 부호 없는 정수(같은 입력 → 같은 값).
- `SongState`에 `meter: number`(마디당 박 수). v1은 늘 4. `initialState`·`completeSong`이 4를 넣는다. `fromJSON`은 없으면 4(세이브 버전은 그대로 1 — 빠진 칸은 기본값 규칙). `isStateFinite`는 meter가 1 이상 정수인지도 본다. `toJSON`은 song을 통째로 쓰므로 자동 포함.
- `src/core/beat.ts`의 `beatInBar`에 선택 인자 `meter = 4`를 더한다.
- `Game`의 `completeSong` 처리: 곡이 바뀌면 `setBeatOrigin(perfNow())`(Task 0) — 새 곡이 1마디 1박부터 시작한다(BPM이 바뀌는데 기준점이 그대로면 박이 튄다).
- `fromJSON`은 `song`을 index·bpm만으로 다시 만들고 있다 — meter도 읽도록 고친다.

**테스트(추가)**

```ts
// src/core/rng.test.ts
import { describe, expect, it } from 'vitest';
import { hashSeed, mulberry32 } from './rng';

describe('rng', () => {
  it('같은 seed는 같은 수열', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('0 이상 1 미만', () => {
    const r = mulberry32(1);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('hashSeed는 결정적이고 입력이 다르면 대개 다르다', () => {
    expect(hashSeed(3, 'rock')).toBe(hashSeed(3, 'rock'));
    expect(hashSeed(3, 'rock')).not.toBe(hashSeed(4, 'rock'));
    expect(hashSeed(3, 'rock')).not.toBe(hashSeed(3, 'blues'));
    expect(Number.isInteger(hashSeed('x'))).toBe(true);
    expect(hashSeed('x')).toBeGreaterThanOrEqual(0);
  });
});
```

- `state.test.ts`: `initialState().song.meter === 4`; meter 0 → `isStateFinite` false.
- `serialize.test.ts`: meter가 없는 세이브 → 4.
- `beat.test.ts`: `beatInBar(1500, 0, 120, 3) === 0`(3박자에서 4번째 박 = 다음 마디 첫 박).
- `game.test.ts`: 곡 완성 뒤 `getSnapshot().beatOriginMs`가 그 순간의 perfNow.

- [ ] 테스트 먼저 → 실패 확인 → 구현 → `npx vitest run` 전부 통과 → Commit `feat(core): 공용 난수, 박자표, 곡 완성 때 박자 기준점`

---

### Task 2: 음악 기초 (음·스케일·코드)

**Files:** Create `src/music/pitch.ts`, `src/music/scale.ts`, `src/music/chord.ts` + 각 `.test.ts`

**pitch.ts**
- `NOTE_NAMES = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B']`
- `pcOf(name: string): number` — 'C','C#','Db','D','D#','Eb',…,'B'를 0~11로. 모르는 이름은 Error.
- `nameOf(pc: number): string` — `NOTE_NAMES[((pc % 12) + 12) % 12]`
- `nearestMidi(pc: number, target: number): number` — 피치 클래스가 pc인 MIDI 중 target에 가장 가까운 것(같이 가까우면 낮은 쪽).

**scale.ts**
- `type ScaleId = 'major' | 'minor' | 'majorPent' | 'minorPent' | 'blues' | 'dorian' | 'mixolydian'`
- `SCALES: Record<ScaleId, readonly number[]>` = major [0,2,4,5,7,9,11], minor [0,2,3,5,7,8,10], majorPent [0,2,4,7,9], minorPent [0,3,5,7,10], blues [0,3,5,6,7,10], dorian [0,2,3,5,7,9,10], mixolydian [0,2,4,5,7,9,10]
- `scaleMidis(rootPc: number, scale: ScaleId, lo: number, hi: number): number[]` — lo~hi(포함) 안의 스케일 음, 오름차순.

**chord.ts**
- `interface Chord { root: number; tones: readonly number[]; symbol: string; numeral: string }` — tones = 근음에서 반음 거리, 오름차순, 0 포함.
- `parseNumeral(numeral: string, keyPc: number): Chord`
  - 문법: `^(b|#)?(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$` (긴 것부터 맞춤)
  - 도수 반음(장음계): I 0, II 2, III 4, IV 5, V 7, VI 9, VII 11. b는 −1, #은 +1. root = (keyPc + 반음) mod 12
  - 대문자 = 장, 소문자 = 단. 접미사:

| 접미사 | 대문자 | 소문자 | 이름 꼬리 |
|---|---|---|---|
| (없음) | [0,4,7] | [0,3,7] | '' / 'm' |
| 7 | [0,4,7,10] | [0,3,7,10] | '7' / 'm7' |
| maj7 | [0,4,7,11] | — | 'maj7' |
| 9 | [0,4,7,10,14] | [0,3,7,10,14] | '9' / 'm9' |
| 6 | [0,4,7,9] | [0,3,7,9] | '6' / 'm6' |
| 5 | [0,7] | [0,7] | '5' |
| sus4 | [0,5,7] | [0,5,7] | 'sus4' |
| ° | — | [0,3,6] | 'dim' |
| °7 | — | [0,3,6,9] | 'dim7' |
| ø7 | — | [0,3,6,10] | 'm7b5' |

  - 표에 없는 조합(예: 대문자 + °)이나 모르는 접미사는 Error.
  - symbol = `nameOf(root)` + 이름 꼬리. numeral = 입력 그대로.

**테스트**

```ts
// src/music/pitch.test.ts
import { describe, expect, it } from 'vitest';
import { nameOf, nearestMidi, pcOf } from './pitch';

describe('pitch', () => {
  it('이름 ↔ 피치 클래스', () => {
    expect(pcOf('C')).toBe(0);
    expect(pcOf('Db')).toBe(1);
    expect(pcOf('C#')).toBe(1);
    expect(pcOf('Bb')).toBe(10);
    expect(nameOf(13)).toBe('C#');
    expect(nameOf(-2)).toBe('Bb');
    expect(() => pcOf('H')).toThrow();
  });
  it('가장 가까운 MIDI, 같으면 낮은 쪽', () => {
    expect(nearestMidi(4, 40)).toBe(40);
    expect(nearestMidi(9, 40)).toBe(45); // 33(7) vs 45(5)
    expect(nearestMidi(10, 40)).toBe(34);
  });
});
```

```ts
// src/music/scale.test.ts
import { describe, expect, it } from 'vitest';
import { scaleMidis } from './scale';

describe('scaleMidis', () => {
  it('A 마이너 펜타토닉, 57~69', () => {
    expect(scaleMidis(9, 'minorPent', 57, 69)).toEqual([57, 60, 62, 64, 67, 69]);
  });
  it('범위 밖은 빼고 오름차순', () => {
    expect(scaleMidis(0, 'major', 61, 65)).toEqual([62, 64, 65]);
  });
});
```

```ts
// src/music/chord.test.ts
import { describe, expect, it } from 'vitest';
import { parseNumeral } from './chord';

describe('parseNumeral (E 장조 = 4)', () => {
  it.each([
    ['I', 4, [0, 4, 7], 'E'],
    ['vi', 1, [0, 3, 7], 'C#m'],
    ['V7', 11, [0, 4, 7, 10], 'B7'],
    ['bVII', 2, [0, 4, 7], 'D'],
    ['ii7', 6, [0, 3, 7, 10], 'F#m7'],
    ['#iv°7', 10, [0, 3, 6, 9], 'Bbdim7'],
    ['iiø7', 6, [0, 3, 6, 10], 'F#m7b5'],
    ['Imaj7', 4, [0, 4, 7, 11], 'Emaj7'],
    ['I5', 4, [0, 7], 'E5'],
    ['bVI', 0, [0, 4, 7], 'C'],
    ['iv', 9, [0, 3, 7], 'Am'],
  ])('%s', (numeral, root, tones, symbol) => {
    const c = parseNumeral(numeral, 4);
    expect(c.root).toBe(root);
    expect(c.tones).toEqual(tones);
    expect(c.symbol).toBe(symbol);
    expect(c.numeral).toBe(numeral);
  });
  it('모르는 것은 Error', () => {
    expect(() => parseNumeral('X', 4)).toThrow();
    expect(() => parseNumeral('I°', 4)).toThrow();
    expect(() => parseNumeral('V13b9', 4)).toThrow();
  });
});
```

- [ ] 테스트 → 실패 → 구현 → 통과 → Commit `feat(music): 음·스케일·코드(로마 숫자)`

---

### Task 3: 장르 데이터와 곡 음악 정하기

**Files:** Create `src/content/genres.ts`, `src/content/genres.test.ts`

**타입**

```ts
import type { InstrumentId } from './instruments';
import type { ScaleId } from '../music/scale';

export type GenreId = 'rock' | 'blues';
export type Tier = 0 | 1 | 3 | 6;
export interface ProgressionDef {
  id: string;
  /** 장르 숙련도(그 장르로 완성한 곡 수)가 이 값 이상이면 나온다 */
  tier: Tier;
  /** 마디마다 로마 숫자 1~2개(2개면 앞 2박·뒤 2박) */
  bars: readonly (readonly string[])[];
}
export type SectionKind = 'verse' | 'chorus' | 'break';
export interface SectionDef { kind: SectionKind; bars: number }
export type DrumKit = 'standard' | 'jazz' | 'brush';
export interface GenreDef {
  id: GenreId;
  name: string;
  bpm: readonly [number, number];
  /** 0 = 스트레이트, 1/3 = 셋잇단 셔플(뒤 8분음표를 셋잇단 셋째 자리로) */
  swing: number;
  keys: readonly string[];
  progressions: readonly ProgressionDef[];
  form: readonly SectionDef[];
  /** 진행 첫 코드가 장조일 때 리드 스케일 */
  leadScale: ScaleId;
  /** 진행 첫 코드가 단조(소문자)일 때 */
  leadScaleMinor: ScaleId;
  kit: DrumKit;
  /** 파트별 GM 프로그램(드럼 제외) */
  programs: Record<Exclude<InstrumentId, 'drums'>, number>;
  /** 장르 간 체감 음량 맞춤(마스터 앞 곱) */
  gain: number;
}
export const GENRES: Record<GenreId, GenreDef>;
export const GENRE_IDS: readonly GenreId[];
export interface SongMusic { genre: GenreId; keyPc: number; progression: ProgressionDef }
/** 곡 번호·장르·숙련도 → 키·진행(결정적: rng = mulberry32(hashSeed('song', index, genre))) */
export function songMusic(index: number, genre: GenreId, mastery: number): SongMusic;
```

**데이터 (그대로 넣는다)**

락: name '락', bpm [90, 120], swing 0, keys ['E','A','D','G','C'], form [verse 8, chorus 8, verse 8, chorus 8, break 4], leadScale 'majorPent', leadScaleMinor 'minorPent', kit 'standard', programs { bass: 33, rhythm: 29, keys: 16, lead: 29 }, gain 1. 진행:

| id | tier | bars |
|---|---|---|
| rock-145 | 0 | I · IV · V · IV |
| rock-pop | 0 | I · V · vi · IV |
| rock-mixo | 1 | I · bVII · IV · I |
| rock-minor-pop | 1 | vi · IV · I · V |
| rock-aeolian | 3 | I · bVI · bVII · I |
| rock-climb | 3 | I · iii · IV · V |
| rock-minor | 6 | i · bVI · bIII · bVII |
| rock-borrowed | 6 | I · IV · iv · I |

블루스: name '블루스', bpm [70, 100], swing 1/3, keys ['A','E','G','C','F'], form [verse 12, chorus 12, verse 12, chorus 12], leadScale 'minorPent', leadScaleMinor 'minorPent', kit 'standard', programs { bass: 33, rhythm: 27, keys: 0, lead: 29 }, gain 1. 진행(12마디, `[a, b]`는 한 마디에 두 코드):

| id | tier | bars |
|---|---|---|
| blues-basic | 0 | I7 I7 I7 I7 · IV7 IV7 I7 I7 · V7 IV7 I7 V7 |
| blues-quick | 1 | I7 IV7 I7 I7 · IV7 IV7 I7 I7 · V7 IV7 I7 V7 |
| blues-turn | 3 | I7 IV7 I7 I7 · IV7 IV7 I7 VI7 · ii7 V7 [I7, VI7] [ii7, V7] |
| blues-jazz | 6 | I7 IV7 I7 [v7, I7] · IV7 #iv°7 I7 VI7 · ii7 V7 [I7, VI7] [ii7, V7] |

**songMusic 규칙**: 숙련도 이하 tier의 진행만 후보. rng로 키(keys 중 하나) → 진행(후보 중 하나) 순서로 고른다.

**테스트**

```ts
// src/content/genres.test.ts
import { describe, expect, it } from 'vitest';
import { parseNumeral } from '../music/chord';
import { pcOf } from '../music/pitch';
import { GENRES, GENRE_IDS, songMusic } from './genres';

describe('장르 데이터', () => {
  it('모든 진행의 모든 코드가 해석된다', () => {
    for (const g of GENRE_IDS) for (const p of GENRES[g].progressions) for (const bar of p.bars) {
      expect(bar.length === 1 || bar.length === 2).toBe(true);
      for (const n of bar) expect(() => parseNumeral(n, 0)).not.toThrow();
    }
  });
  it('형식 길이는 진행 길이의 배수', () => {
    for (const g of GENRE_IDS) {
      const total = GENRES[g].form.reduce((a, s) => a + s.bars, 0);
      for (const p of GENRES[g].progressions) expect(total % p.bars.length).toBe(0);
    }
  });
  it('키 이름이 올바르다', () => {
    for (const g of GENRE_IDS) for (const k of GENRES[g].keys) expect(() => pcOf(k)).not.toThrow();
  });
  it('tier 0 진행이 장르마다 있다', () => {
    for (const g of GENRE_IDS) expect(GENRES[g].progressions.some((p) => p.tier === 0)).toBe(true);
  });
  it('블루스 진행은 12마디', () => {
    for (const p of GENRES.blues.progressions) expect(p.bars.length).toBe(12);
  });
});

describe('songMusic', () => {
  it('결정적', () => {
    expect(songMusic(5, 'rock', 0)).toEqual(songMusic(5, 'rock', 0));
  });
  it('숙련도 0이면 tier 0 진행만', () => {
    for (let i = 0; i < 50; i++) expect(songMusic(i, 'rock', 0).progression.tier).toBe(0);
  });
  it('숙련도가 높으면 높은 tier도 나온다', () => {
    const tiers = new Set(Array.from({ length: 200 }, (_, i) => songMusic(i, 'blues', 6).progression.tier));
    expect(tiers.has(6)).toBe(true);
  });
  it('키는 장르 키 목록 안', () => {
    const allowed = GENRES.rock.keys.map(pcOf);
    for (let i = 0; i < 50; i++) expect(allowed).toContain(songMusic(i, 'rock', 0).keyPc);
  });
});
```

- [ ] 테스트 → 실패 → 구현 → 통과 → Commit `feat(content): 락·블루스 장르 데이터와 곡 음악 정하기`

---

### Task 4: 패턴 형식과 해석기

**Files:** Create `src/audio/jam/types.ts`, `src/audio/jam/patternFormat.ts`, `src/audio/jam/patternFormat.test.ts`

**types.ts**

```ts
import type { InstrumentId } from '../../content/instruments';
export type Part = InstrumentId | 'tap';
export type Level = 0 | 1 | 2 | 3 | 4 | 5;
export interface NoteEvent {
  part: Part;
  /** 마디 시작부터 박 단위(스윙 적용 전) */
  beat: number;
  /** 길이(박) */
  dur: number;
  midi: number;
  /** 0~1 */
  vel: number;
  /** GM 드럼 번호면 true */
  drum: boolean;
}
/** 박 → 그 자리 코드(마디 안 코드가 둘이면 2박에서 바뀜) */
export type ChordAt = (beat: number) => import('../../music/chord').Chord;
export const LEVEL_THRESHOLDS: readonly number[] = [1, 10, 25, 50, 100];
/** 보유 수 → 단계(0 = 안 들림) */
export function levelOf(owned: number): Level;
```

**patternFormat.ts** — 모든 패턴은 한 마디(meter 박)를 `steps`칸으로 나눈 문자열. 칸 하나 = `meter / steps`박. 문자열 길이는 steps와 같아야 한다(다르면 Error).

```ts
export type DrumLane = 'kick' | 'snare' | 'hat' | 'openHat' | 'ride' | 'crash' | 'sidestick' | 'tomHi' | 'tomLo';
export const DRUM_NOTE: Record<DrumLane, number> = { kick: 36, snare: 38, hat: 42, openHat: 46, ride: 51, crash: 49, sidestick: 37, tomHi: 48, tomLo: 45 };
export interface DrumPattern { steps: number; lanes: Partial<Record<DrumLane, string>> }
export interface BassPattern { steps: number; line: string; register: number }
export type Voicing = 'power' | 'triad' | 'seventh' | 'shell';
export interface CompPattern { kind: 'comp'; steps: number; hits: string; voicing: Voicing; register: number }
export interface ArpPattern { kind: 'arp'; steps: number; notes: string; register: number }
export type KeysPattern = CompPattern | ArpPattern;

export function drumEvents(p: DrumPattern, meter: number): NoteEvent[];
export function bassEvents(p: BassPattern, chordAt: ChordAt, nextRoot: number, meter: number): NoteEvent[];
export function compEvents(p: CompPattern, part: 'rhythm' | 'keys', chordAt: ChordAt, meter: number): NoteEvent[];
export function arpEvents(p: ArpPattern, part: 'keys', chordAt: ChordAt, meter: number): NoteEvent[];
export function voice(chord: Chord, voicing: Voicing, register: number): number[];
```

규칙:
- **드럼** 문자: `X` 세기 0.9, `x` 0.7, `o` 0.4, `.` 쉼. 길이(dur) = 칸 하나. part 'drums', drum true, midi = DRUM_NOTE.
- **베이스** 문자: `R` 근음, `3` 코드 둘째 구성음, `5` 완전5도(근음+7), `6` 근음+9, `7` 코드에 7음이 있으면 그 음(10 또는 11), 없으면 근음+12, `8` 근음+12, `A` 다음 코드 근음(nextRoot, 피치 클래스)의 반음 아래, `-` 앞 음 늘이기, `.` 쉼. 음높이: 근음 MIDI = `nearestMidi(chord.root, register)`, 나머지는 그 근음 기준 위로. `A`는 `nearestMidi(nextRoot, register) - 1`. 세기 0.75(박 머리 = 칸 위치가 정수 박이면 0.8). dur = 칸 하나 × (뒤따르는 `-` 수 + 1).
- **컴핑** 문자: `X` 0.75, `x` 0.5, `-` 늘이기, `.` 쉼. 칸마다 그 자리 코드로 `voice(...)`의 음을 모두(같은 beat) 낸다.
- **voice**: power = [r, r+7, r+12], triad = 코드 앞 세 구성음, seventh = 구성음 앞 네 개(셋뿐이면 셋 + 근음 옥타브), shell = [r, r+3째 구성음(3도), r+7음(없으면 5도)] — 여기서 r = `nearestMidi(chord.root, register)`, 각 구성음은 r + tones[i]. 결과 오름차순.
- **아르페지오** 문자: `1`~`9` = `voice(chord, 'seventh', register)`의 n번째 음(1부터, 넘치면 마지막 음 + 12), `-` 늘이기, `.` 쉼. 세기 0.55.

**테스트**

```ts
// src/audio/jam/patternFormat.test.ts
import { describe, expect, it } from 'vitest';
import { parseNumeral } from '../../music/chord';
import { arpEvents, bassEvents, compEvents, drumEvents, voice } from './patternFormat';
import { levelOf } from './types';

const E = parseNumeral('I', 4); // E
const A7 = parseNumeral('IV7', 4); // A7
const at = (c = E) => () => c;

describe('levelOf', () => {
  it.each([[0, 0], [1, 1], [9, 1], [10, 2], [25, 3], [50, 4], [99, 4], [100, 5], [500, 5]])('%s대 → %s', (n, l) => {
    expect(levelOf(n)).toBe(l);
  });
});

describe('drumEvents', () => {
  it('16칸 킥·스네어', () => {
    const ev = drumEvents({ steps: 16, lanes: { kick: 'X.......x.......', snare: '....X.......o...' } }, 4);
    expect(ev.map((e) => [e.midi, e.beat, e.vel])).toEqual([
      [36, 0, 0.9],
      [36, 2, 0.7],
      [38, 1, 0.9],
      [38, 3, 0.4],
    ]);
    expect(ev.every((e) => e.drum && e.part === 'drums' && e.dur === 0.25)).toBe(true);
  });
  it('길이가 다르면 Error', () => {
    expect(() => drumEvents({ steps: 16, lanes: { kick: 'X...' } }, 4)).toThrow();
  });
});

describe('bassEvents', () => {
  it('근음 늘이기와 접근음', () => {
    const ev = bassEvents({ steps: 8, line: 'R-5-8-.A', register: 40 }, at(), 9, 4);
    expect(ev.map((e) => [e.midi, e.beat, e.dur])).toEqual([
      [40, 0, 1],
      [47, 1, 1],
      [52, 2, 1],
      [44, 3.5, 0.5], // A(9)의 register 40에 가장 가까운 음 45(33은 7 차이) - 1
    ]);
  });
  it('7은 코드의 7음', () => {
    const ev = bassEvents({ steps: 4, line: 'R357', register: 45 }, at(A7), 9, 4);
    expect(ev.map((e) => e.midi)).toEqual([45, 49, 52, 55]);
  });
});

describe('voice', () => {
  it('power / triad / seventh / shell', () => {
    expect(voice(E, 'power', 40)).toEqual([40, 47, 52]);
    expect(voice(E, 'triad', 52)).toEqual([52, 56, 59]);
    expect(voice(A7, 'seventh', 57)).toEqual([57, 61, 64, 67]);
    expect(voice(A7, 'shell', 57)).toEqual([57, 61, 67]);
    expect(voice(E, 'seventh', 52)).toEqual([52, 56, 59, 64]);
  });
});

describe('compEvents / arpEvents', () => {
  it('코드를 한꺼번에', () => {
    const ev = compEvents({ kind: 'comp', steps: 4, hits: 'X-x.', voicing: 'triad', register: 52 }, 'rhythm', at(), 4);
    expect(ev.filter((e) => e.beat === 0).map((e) => e.midi)).toEqual([52, 56, 59]);
    expect(ev.filter((e) => e.beat === 0).every((e) => e.dur === 2 && e.vel === 0.75)).toBe(true);
    expect(ev.filter((e) => e.beat === 2).every((e) => e.vel === 0.5)).toBe(true);
    expect(ev.some((e) => e.beat === 3)).toBe(false);
  });
  it('아르페지오, 넘치면 옥타브 위', () => {
    const ev = arpEvents({ kind: 'arp', steps: 4, notes: '1245', register: 52 }, 'keys', at(), 4);
    expect(ev.map((e) => e.midi)).toEqual([52, 56, 64, 76]);
  });
  it('마디 안에서 코드가 바뀌면 그 자리 코드', () => {
    const chordAt = (b: number) => (b < 2 ? E : A7);
    const ev = compEvents({ kind: 'comp', steps: 2, hits: 'XX', voicing: 'power', register: 40 }, 'rhythm', chordAt, 4);
    expect(ev.filter((e) => e.beat === 2).map((e) => e.midi)[0]).toBe(45); // A: 40에 가장 가까운 A는 45
  });
});
```

- [ ] 테스트 → 실패 → 구현 → 통과 → Commit `feat(jam): 패턴 형식과 해석기`

---

### Task 5: 락·블루스 패턴 표와 리드 생성기

**Files:** Create `src/audio/jam/lead.ts`, `src/audio/jam/patterns/rock.ts`, `src/audio/jam/patterns/blues.ts`, `src/audio/jam/patterns/index.ts`, `src/audio/jam/patterns/patterns.test.ts`, `src/audio/jam/lead.test.ts`

**patterns/index.ts 타입**

```ts
export type LevelTable<T> = Record<1 | 2 | 3 | 4 | 5, T>;
export interface LeadStyle {
  register: readonly [number, number];
  /** 한 마디 리듬 칸(8칸, 'x' 음 · '-' 늘이기 · '.' 쉼) 후보 */
  cells: readonly string[];
  /** 이 마디 수마다 프레이즈 시작 */
  phraseEvery: number;
  /** 프레이즈 길이(마디) */
  phraseBars: number;
  /** 한 번에 움직이는 최대 스케일 칸 */
  maxStep: number;
}
export interface GenrePatterns {
  drums: LevelTable<DrumPattern>;
  drumFill: DrumPattern;
  drumBreak: DrumPattern;
  bass: LevelTable<BassPattern>;
  rhythm: LevelTable<CompPattern>;
  keys: LevelTable<KeysPattern>;
  lead: LevelTable<LeadStyle>;
}
export const PATTERNS: Record<GenreId, GenrePatterns>;
```

**락 (16칸, 4/4) — 그대로 넣는다**

드럼:
| 단계 | 레인 |
|---|---|
| 1 | kick `X.......X.......` |
| 2 | kick `X.......X.......` · snare `....X.......X...` |
| 3 | kick `X.......X.......` · snare `....X.......X...` · hat `x.x.x.x.x.x.x.x.` |
| 4 | kick `X.....x.X.x.....` · snare `....X.......X...` · hat `x.x.x.x.x.x.x.x.` |
| 5 | kick `X.....x.X.x...x.` · snare `....X..o....X...` · hat `xoxoxoxoxoxoxoxo` |
| fill | kick `X...............` · snare `....X.......xxXX` · tomHi `........X.x.....` · tomLo `..........x.....` |
| break | kick `X.......X.......` · hat `x...x...x...x...` |

베이스(register 40):
| 단계 | line |
|---|---|
| 1 | `R-------R-------` |
| 2 | `R---R---R---R---` |
| 3 | `R.R.R.R.R.R.R.R.` |
| 4 | `R.R.R.R.R.R.5.8.` |
| 5 | `R.R.R.8.R.R.5.A.` |

리듬기타(voicing power, register 45):
| 단계 | hits |
|---|---|
| 1 | `X---------------` |
| 2 | `X-------X-------` |
| 3 | `X---X---X---X---` |
| 4 | `X.x.X.x.X.x.X.x.` |
| 5 | `X.xxX.x.X.xxX.x.` |

키보드(오르간, register 60):
| 단계 | 패턴 |
|---|---|
| 1 | comp triad `X---------------` |
| 2 | comp triad `X-------X-------` |
| 3 | comp triad `....X---....X---` |
| 4 | arp `1.2.3.2.1.2.3.2.` |
| 5 | arp `1.2.3.4.3.2.3.4.` |

리드(register [64, 84], maxStep 2):
| 단계 | phraseEvery | phraseBars | cells |
|---|---|---|---|
| 1 | 8 | 1 | `x---x---`, `..x---x-`, `x-x-----` |
| 2 | 4 | 1 | `x-x-x---`, `..x-x-x-`, `x---x-x-` |
| 3 | 4 | 2 | `x-xxx---`, `x-x-x-x-`, `..xxx-x-` |
| 4 | 4 | 2 | `xxx-x-x-`, `x-xxx-xx`, `.xx-xxx-` |
| 5 | 4 | 2 | `xxxxx-x-`, `x-xxxxx-`, `xx-xxxx-` |

**블루스 (8칸 = 8분음표, 스윙은 Task 6이 적용) — 그대로 넣는다**

드럼:
| 단계 | 레인 |
|---|---|
| 1 | kick `X...X...` |
| 2 | kick `X...X...` · snare `..X...X.` |
| 3 | kick `X...X...` · snare `..X...X.` · hat `xxxxxxxx` |
| 4 | kick `X...X..x` · snare `..X...Xo` · hat `xxxxxxxx` |
| 5 | kick `X...X..x` · snare `.oX..oX.` · hat `Xxxxxxxx` |
| fill | kick `X.......` · snare `..X.xxXX` · tomHi `....x...` |
| break | kick `X.......` · hat `x.x.x.x.` |

베이스(register 40):
| 단계 | line |
|---|---|
| 1 | `R-------` |
| 2 | `R-R-R-R-` |
| 3 | `R-R-5-5-` |
| 4 | `R-3-5-6-` |
| 5 | `R3567653` |

리듬기타(클린, register 52):
| 단계 | voicing | hits |
|---|---|---|
| 1 | shell | `X-------` |
| 2 | shell | `X---X---` |
| 3 | shell | `..X-..X-` |
| 4 | seventh | `X-x-X-x-` |
| 5 | seventh | `X.xxX.xx` |

키보드(피아노, register 60):
| 단계 | 패턴 |
|---|---|
| 1 | comp seventh `X-------` |
| 2 | comp seventh `..X-..X-` |
| 3 | comp seventh `x.X-x.X-` |
| 4 | arp `1234321.` |
| 5 | arp `1.3.4.3.` |

리드(register [62, 84], maxStep 2): 락과 같은 phraseEvery·phraseBars·cells.

**lead.ts**

```ts
export interface LeadContext {
  style: LeadStyle;
  scaleMidis: readonly number[];   // 장르 리드 스케일 × 키, style.register 안
  chordAt: ChordAt;
  meter: number;
  barInSection: number;
  rand: () => number;
}
/** 이 마디의 리드 음. 프레이즈 밖이면 [] */
export function leadBar(ctx: LeadContext): NoteEvent[];
```

규칙:
- 프레이즈 안 = `barInSection % phraseEvery < phraseBars`. 밖이면 빈 배열(쉬는 마디).
- 리듬: cells 중 rand로 하나. 칸 하나 = meter/8 박. `x`마다 음, `-`는 앞 음 늘이기.
- 음높이: 프레이즈 첫 음(= barInSection % phraseEvery === 0 인 마디의 첫 음)은 스케일 음 중 register 가운데에 가장 가까운 **코드 구성음**(없으면 가장 가까운 스케일 음). 그다음은 앞 음의 스케일 칸에서 rand로 −maxStep~+maxStep(0 제외) 움직임, 스케일 범위 안으로 자름.
- 정박(박 위치가 정수 0, 2)에 오는 음은 스케일 음 중 가장 가까운 코드 구성음으로 맞춘다(코드 구성음 = 피치 클래스가 `(chord.root + tone) % 12`인 것).
- 프레이즈 마지막 마디의 마지막 음은 코드 구성음, 길이는 마디 끝까지.
- 세기 0.6~0.72(rand). part 'lead', drum false.
- 다음 마디가 같은 프레이즈의 이어짐일 때 앞 마디의 마지막 음을 알아야 하므로, `leadBar`는 `ctx.prevMidi?: number`를 받는다(없으면 프레이즈 첫 음 규칙). renderBar(Task 6)가 이전 마디 결과로 넘긴다 — 결정성을 위해 이전 마디를 다시 계산해도 같은 결과가 나와야 한다(seed가 마디 번호로 정해지므로 그렇다).

**테스트**

```ts
// src/audio/jam/patterns/patterns.test.ts
import { describe, expect, it } from 'vitest';
import { GENRE_IDS } from '../../../content/genres';
import { PATTERNS } from './index';

const LEVELS = [1, 2, 3, 4, 5] as const;
const len = (s: string, n: number) => expect(s.length).toBe(n);

describe('패턴 표', () => {
  it('모든 문자열 길이가 steps와 같다', () => {
    for (const g of GENRE_IDS) {
      const p = PATTERNS[g];
      for (const l of LEVELS) {
        for (const lane of Object.values(p.drums[l].lanes)) len(lane!, p.drums[l].steps);
        len(p.bass[l].line, p.bass[l].steps);
        len(p.rhythm[l].hits, p.rhythm[l].steps);
        const k = p.keys[l];
        len(k.kind === 'comp' ? k.hits : k.notes, k.steps);
        for (const c of p.lead[l].cells) len(c, 8);
      }
      for (const d of [p.drumFill, p.drumBreak]) for (const lane of Object.values(d.lanes)) len(lane!, d.steps);
    }
  });
  it('리드는 쉬는 마디가 절반 이상', () => {
    for (const g of GENRE_IDS) for (const l of LEVELS) {
      const s = PATTERNS[g].lead[l];
      expect(s.phraseBars / s.phraseEvery).toBeLessThanOrEqual(0.5);
    }
  });
  it('단계가 오를수록 드럼 타격이 줄지 않는다', () => {
    for (const g of GENRE_IDS) {
      const hits = LEVELS.map((l) => Object.values(PATTERNS[g].drums[l].lanes).join('').replace(/\./g, '').length);
      for (let i = 1; i < hits.length; i++) expect(hits[i]).toBeGreaterThanOrEqual(hits[i - 1]);
    }
  });
});
```

```ts
// src/audio/jam/lead.test.ts
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/rng';
import { parseNumeral } from '../../music/chord';
import { scaleMidis } from '../../music/scale';
import { leadBar } from './lead';
import { PATTERNS } from './patterns';

const style = PATTERNS.rock.lead[3];
const scale = scaleMidis(4, 'majorPent', style.register[0], style.register[1]);
const E = parseNumeral('I', 4);
const ctx = (bar: number, seed = 1) => ({ style, scaleMidis: scale, chordAt: () => E, meter: 4, barInSection: bar, rand: mulberry32(seed) });

describe('leadBar', () => {
  it('프레이즈 밖은 쉰다', () => {
    expect(leadBar(ctx(2))).toEqual([]); // phraseEvery 4, phraseBars 2 → 2,3 마디는 쉼
  });
  it('음은 스케일 안, 음역 안, 마디 안', () => {
    for (let seed = 1; seed < 50; seed++) for (const e of leadBar(ctx(0, seed))) {
      expect(scale).toContain(e.midi);
      expect(e.beat).toBeGreaterThanOrEqual(0);
      expect(e.beat + e.dur).toBeLessThanOrEqual(4 + 1e-9);
      expect(e.vel).toBeGreaterThanOrEqual(0.6);
      expect(e.vel).toBeLessThanOrEqual(0.72);
    }
  });
  it('정박 음과 프레이즈 끝 음은 코드 구성음', () => {
    const chordPcs = new Set(E.tones.map((t) => (E.root + t) % 12));
    for (let seed = 1; seed < 50; seed++) {
      const ev = leadBar(ctx(1, seed)); // 프레이즈 마지막 마디
      for (const e of ev) if (e.beat === 0 || e.beat === 2) expect(chordPcs.has(e.midi % 12)).toBe(true);
      if (ev.length) {
        const last = ev[ev.length - 1];
        expect(chordPcs.has(last.midi % 12)).toBe(true);
        expect(last.beat + last.dur).toBeCloseTo(4);
      }
    }
  });
  it('같은 입력이면 같은 결과', () => {
    expect(leadBar(ctx(0, 9))).toEqual(leadBar(ctx(0, 9)));
  });
});
```

- [ ] 테스트 → 실패 → 구현 → 통과 → Commit `feat(jam): 락·블루스 패턴 표와 리드 생성기`

---

### Task 6: 편곡, 마디 렌더, BGM 규칙

**Files:** Create `src/audio/jam/spec.ts`, `src/audio/jam/arrange.ts`, `src/audio/jam/bgm.ts` + `arrange.test.ts`, `bgm.test.ts`, `spec.test.ts`

**spec.ts**

```ts
export interface JamSpec {
  genre: GenreId;
  keyPc: number;
  progression: ProgressionDef;
  bpm: number;
  meter: number;
  levels: Record<InstrumentId, Level>;
  /** 곡마다 다른 seed(hashSeed('jam', song.index, genre)) */
  seed: number;
}
/** 게임 상태 → 잼 구성. 장르는 계획 3 전까지 'rock'(override로 바꿀 수 있음, 개발 도구용), 숙련도 0 */
export function jamSpec(s: GameState, override?: { genre?: GenreId }): JamSpec;
```
bpm·meter는 `s.song`에서, 키·진행은 `songMusic(s.song.index, genre, 0)`, levels는 `levelOf(s.owned[id])`.

**arrange.ts**

```ts
export interface SectionPos { kind: SectionKind; barInSection: number; sectionBars: number; isLastBar: boolean; isFirstBar: boolean }
export function sectionAt(form: readonly SectionDef[], bar: number): SectionPos; // 형식을 반복
export function chordsForBar(spec: JamSpec, bar: number): { chordAt: ChordAt; nextRoot: number };
/** 마디 하나의 음(스윙·휴머나이즈·세기 상한 적용 전, beat 기준) */
export function arrangeBar(spec: JamSpec, bar: number): NoteEvent[];
/** arrangeBar + bgm 규칙(applyBgm) — 스케줄러가 부르는 것 */
export function renderBar(spec: JamSpec, bar: number): NoteEvent[];
```

규칙:
- 진행: 마디 b의 코드 = `progression.bars[b % 길이]`, 숫자가 둘이면 박 < meter/2 → 앞, 아니면 뒤. nextRoot = 다음 마디 첫 코드 근음.
- 섹션별 단계(악기 단계 L, 0이면 그 악기는 늘 조용):
  - verse: max(1, L − 1)
  - chorus: L
  - break: 드럼 = drumBreak, 베이스 = 마디 첫 박 근음 하나(dur = meter, 세기 0.6), 리듬기타 = 1단계 패턴, 키보드 = 1단계 패턴, 리드 = 없음
- 드럼 필: 섹션 마지막 마디이고 드럼 L ≥ 4이면(break 제외) 그 마디는 drumFill.
- 크래시: 코러스 첫 마디 첫 박, 드럼 L ≥ 3이면 crash(49) 세기 0.7 하나 더.
- 리드: 진행 첫 코드가 대문자면 장르 leadScale을 키 근음(keyPc)에서, 소문자면 leadScaleMinor를 **그 첫 코드의 근음**에서(예: vi로 시작하는 진행은 vi 마이너 펜타 = 키의 장조 펜타와 같은 음들, i로 시작하면 키 근음) — `scaleMidis(scaleRoot, scale, style.register[0], style.register[1])`. rand = `mulberry32(hashSeed(spec.seed, 'lead', bar))`. prevMidi는 같은 프레이즈의 앞 마디가 있으면 `arrangeBar`를 그 마디로 다시 계산해 리드 마지막 음을 얻는다(재귀는 한 단계, phraseBars ≤ 2).

**bgm.ts** — BGM 규칙(설계서 3.1~3.2)

```ts
export const VEL_CAP: Record<Part, number> = { drums: 0.85, bass: 0.8, rhythm: 0.7, keys: 0.65, lead: 0.6, tap: 0.5 };
/** 심벌류(하이햇·오픈 하이햇·라이드·크래시)는 세기 × 0.6 */
export const CYMBAL_SCALE = 0.6;
export const CYMBAL_NOTES: ReadonlySet<number> = new Set([42, 46, 51, 49]);
export const TIMING_JITTER_SEC = 0.006;
export const VEL_JITTER = 0.06;
export const STRUM_SEC = 0.012;
/** 스윙: 박 안 위치가 0.5인 음을 swing × 0.5박 늦춘다(1/3이면 셋잇단 셋째 자리) */
export function swingBeat(beat: number, swing: number): number;
export interface TimedNote extends NoteEvent { offsetSec: number }
/** 세기 상한·심벌 낮춤·세기 흔들기(±VEL_JITTER, 상한 안)·타이밍 흔들기(±TIMING_JITTER_SEC)·리듬기타 스트럼(같은 beat의 음을 낮은 음부터 STRUM_SEC씩) */
export function applyBgm(events: NoteEvent[], swing: number, rand: () => number): TimedNote[];
// 타이밍 흔들기는 (part, beat) 묶음마다 한 번 뽑아 그 묶음 음 모두에 같게 더한다 — 코드의 스트럼 간격(STRUM_SEC)이 흔들기로 뒤섞이지 않게. 세기 흔들기는 음마다.
```
- applyBgm은 beat에 스윙을 적용한 새 beat를 넣고, offsetSec에 흔들기·스트럼(초)을 넣는다. 세기는 [0.05, VEL_CAP[part]]로 자른다(심벌은 낮춘 뒤 자름).
- renderBar의 rand = `mulberry32(hashSeed(spec.seed, 'bgm', bar))`, swing = `GENRES[genre].swing`.

**테스트**

```ts
// src/audio/jam/arrange.test.ts
import { describe, expect, it } from 'vitest';
import { GENRES } from '../../content/genres';
import { initialState, type GameState } from '../../core/state';
import { arrangeBar, renderBar, sectionAt } from './arrange';
import { jamSpec } from './spec';

function withOwned(o: Partial<GameState['owned']>): GameState {
  const s = initialState();
  return { ...s, owned: { ...s.owned, ...o } };
}

describe('sectionAt (락 형식 8·8·8·8·4 = 36마디)', () => {
  const form = GENRES.rock.form;
  it.each([
    [0, 'verse', 0, true, false],
    [7, 'verse', 7, false, true],
    [8, 'chorus', 0, true, false],
    [35, 'break', 3, false, true],
    [36, 'verse', 0, true, false],
  ])('마디 %s', (bar, kind, inSec, first, last) => {
    const p = sectionAt(form, bar);
    expect(p.kind).toBe(kind);
    expect(p.barInSection).toBe(inSec);
    expect(p.isFirstBar).toBe(first);
    expect(p.isLastBar).toBe(last);
  });
});

describe('arrangeBar', () => {
  it('악기가 없으면 조용', () => {
    expect(arrangeBar(jamSpec(initialState()), 0)).toEqual([]);
  });
  it('드럼 1대면 드럼만', () => {
    const ev = arrangeBar(jamSpec(withOwned({ drums: 1 })), 8);
    expect(ev.length).toBeGreaterThan(0);
    expect(ev.every((e) => e.part === 'drums')).toBe(true);
  });
  it('벌스는 한 단계 낮다: 드럼 10대(2단계)면 벌스는 킥만', () => {
    const ev = arrangeBar(jamSpec(withOwned({ drums: 10 })), 0);
    expect(new Set(ev.map((e) => e.midi))).toEqual(new Set([36]));
  });
  it('코러스 첫 마디에 크래시(드럼 3단계 이상)', () => {
    const ev = arrangeBar(jamSpec(withOwned({ drums: 25 })), 8);
    expect(ev.some((e) => e.midi === 49 && e.beat === 0)).toBe(true);
  });
  it('섹션 끝 마디는 필(드럼 4단계 이상)', () => {
    const ev = arrangeBar(jamSpec(withOwned({ drums: 50 })), 15);
    expect(ev.some((e) => e.midi === 48)).toBe(true); // tomHi
  });
  it('브레이크에는 리드가 없다', () => {
    const s = withOwned({ drums: 100, bass: 100, rhythm: 100, keys: 100, lead: 100 });
    for (const bar of [32, 33, 34, 35]) expect(arrangeBar(jamSpec(s), bar).some((e) => e.part === 'lead')).toBe(false);
  });
  it('결정적', () => {
    const s = withOwned({ drums: 30, bass: 30, rhythm: 30, keys: 30, lead: 30 });
    expect(renderBar(jamSpec(s), 9)).toEqual(renderBar(jamSpec(s), 9));
  });
  it('블루스 override는 12마디 진행의 V7을 9번째 마디에 쓴다', () => {
    const spec = jamSpec(withOwned({ bass: 1 }), { genre: 'blues' });
    expect(spec.progression.bars[8][0]).toBe('V7');
  });
});
```

```ts
// src/audio/jam/bgm.test.ts
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/rng';
import { applyBgm, swingBeat, VEL_CAP } from './bgm';
import type { NoteEvent } from './types';

const ev = (p: Partial<NoteEvent>): NoteEvent => ({ part: 'keys', beat: 0, dur: 1, midi: 60, vel: 0.5, drum: false, ...p });

describe('swingBeat', () => {
  it('뒤 8분음표만 늦춘다', () => {
    expect(swingBeat(0.5, 1 / 3)).toBeCloseTo(0.6667, 3);
    expect(swingBeat(1.5, 1 / 3)).toBeCloseTo(1.6667, 3);
    expect(swingBeat(1, 1 / 3)).toBe(1);
    expect(swingBeat(0.25, 1 / 3)).toBe(0.25);
    expect(swingBeat(0.5, 0)).toBe(0.5);
  });
});

describe('applyBgm', () => {
  it('세기 상한', () => {
    const out = applyBgm([ev({ part: 'lead', vel: 1 }), ev({ part: 'drums', vel: 1, midi: 36, drum: true })], 0, mulberry32(1));
    expect(out[0].vel).toBeLessThanOrEqual(VEL_CAP.lead);
    expect(out[1].vel).toBeLessThanOrEqual(VEL_CAP.drums);
  });
  it('심벌은 더 작게', () => {
    for (let s = 1; s < 30; s++) {
      const [kick, hat] = applyBgm([ev({ part: 'drums', vel: 0.9, midi: 36, drum: true }), ev({ part: 'drums', vel: 0.9, midi: 42, drum: true })], 0, mulberry32(s));
      expect(hat.vel).toBeLessThan(kick.vel);
    }
  });
  it('타이밍 흔들기는 ±6ms 안', () => {
    for (let s = 1; s < 30; s++) for (const t of applyBgm([ev({})], 0, mulberry32(s))) expect(Math.abs(t.offsetSec)).toBeLessThanOrEqual(0.006 + 1e-9);
  });
  it('리듬기타는 낮은 음부터 스트럼', () => {
    const out = applyBgm([64, 52, 59].map((m) => ev({ part: 'rhythm', midi: m })), 0, mulberry32(3));
    const byMidi = [...out].sort((a, b) => a.midi - b.midi);
    expect(byMidi[1].offsetSec - byMidi[0].offsetSec).toBeCloseTo(0.012, 6);
    expect(byMidi[2].offsetSec - byMidi[0].offsetSec).toBeCloseTo(0.024, 6);
  });
});
```

`spec.test.ts`: 초기 상태 → levels 모두 0, genre 'rock', meter 4; override blues → genre 'blues'; 드럼 25대 → levels.drums === 3.

- [ ] 테스트 → 실패 → 구현 → 통과 → Commit `feat(jam): 편곡·마디 렌더·BGM 규칙`

---

### Task 7: 오디오 시계와 스케줄러

**Files:** Create `src/audio/engine/clock.ts`, `src/audio/engine/scheduler.ts` + 테스트

게임 박자 격자(Game의 `beatOriginMs`, `performance.now()` 기준)가 기준이다. 오디오는 그 격자에 맞춰 **들리는 시각**이 박에 오도록 예약한다.

**clock.ts (코드 그대로)**

```ts
/**
 * 게임 박자 격자(performance.now ms) ↔ 오디오 시각(AudioContext 초).
 * getOutputTimestamp()가 있으면 그 짝(contextTime ↔ performanceTime)이 "스피커에서 나오는 시각" 기준이라 출력 지연이 이미 들어 있다.
 * 없으면 currentTime + 지연(outputLatency 또는 baseLatency)을 빼서 맞춘다.
 */
export interface ClockAnchor {
  ctxTime: number;
  perfMs: number;
  latencySec: number;
}

export interface CtxLike {
  currentTime: number;
  outputLatency?: number;
  baseLatency?: number;
  getOutputTimestamp?: () => { contextTime?: number; performanceTime?: number };
}

export function readAnchor(ctx: CtxLike, perfNow: number): ClockAnchor {
  const ts = ctx.getOutputTimestamp?.();
  if (ts && ts.contextTime !== undefined && ts.performanceTime !== undefined && ts.performanceTime > 0) {
    return { ctxTime: ts.contextTime, perfMs: ts.performanceTime, latencySec: 0 };
  }
  return { ctxTime: ctx.currentTime, perfMs: perfNow, latencySec: ctx.outputLatency || ctx.baseLatency || 0 };
}

/** 이 perf 시각에 들리게 하려면 예약할 오디오 시각 */
export function ctxTimeFor(perfMs: number, a: ClockAnchor): number {
  return a.ctxTime + (perfMs - a.perfMs) / 1000 - a.latencySec;
}

export function barDurMs(bpm: number, meter: number): number {
  return (60000 / bpm) * meter;
}

export function barStartMs(originMs: number, bpm: number, meter: number, bar: number): number {
  return originMs + bar * barDurMs(bpm, meter);
}
```

**scheduler.ts**

```ts
export interface Grid { originMs: number; bpm: number; meter: number }
export interface ScheduledNote { part: Part; ctxTime: number; durSec: number; midi: number; vel: number; drum: boolean }
export interface SchedulerDeps {
  perfNow(): number;
  anchor(): ClockAnchor;
  grid(): Grid;
  /** 마디 하나의 음(TimedNote, beat는 스윙 적용 뒤) */
  render(bar: number): TimedNote[];
  play(notes: ScheduledNote[]): void;
  /** 마디 시작 직전에 불림(백엔드 교체·프로그램 설정용). 그 마디 시작 오디오 시각을 준다 */
  onBarStart?(bar: number, ctxTime: number): void;
  /** 미리 예약할 길이(ms). 없으면 LOOKAHEAD_MS. 컨트롤러가 document.hidden이면 HIDDEN_LOOKAHEAD_MS를 준다 */
  lookaheadMs?(): number;
}
export const LOOKAHEAD_MS = 250;
export const HIDDEN_LOOKAHEAD_MS = 1500;
export const TICK_MS = 25;
/** 이번에 예약할 마디들: 시작 시각이 now ~ now+lookahead 안이고 아직 예약하지 않은 것. 처음이면 now 이후 첫 마디부터(시작한 마디는 건너뜀) */
export function barsDue(nowMs: number, g: Grid, lastBar: number | null, lookaheadMs: number): number[];
export class JamScheduler {
  constructor(deps: SchedulerDeps);
  /** 한 번 돌기: 격자가 바뀌었으면(origin·bpm·meter) lastBar를 비운다 */
  tick(): void;
  start(): void;  // setInterval(tick, TICK_MS)
  stop(): void;
}
```
- `tick`: `bars = barsDue(...)`; 마디마다 `onBarStart?.(bar, ctxTimeFor(barStart, anchor))`, 그다음 render → 음마다 `ctxTime = ctxTimeFor(barStart + beat × beatMs, anchor) + offsetSec`, `durSec = dur × beatMs / 1000`; 이미 지난 시각(ctxTime < anchor 기준 지금)이면 버림. 모은 음을 play 한 번.

**테스트**

```ts
// src/audio/engine/clock.test.ts
import { describe, expect, it } from 'vitest';
import { barStartMs, ctxTimeFor, readAnchor } from './clock';

describe('clock', () => {
  it('getOutputTimestamp가 있으면 그 짝을 쓴다', () => {
    const a = readAnchor({ currentTime: 10, getOutputTimestamp: () => ({ contextTime: 9.9, performanceTime: 5000 }) }, 5100);
    expect(a).toEqual({ ctxTime: 9.9, perfMs: 5000, latencySec: 0 });
    expect(ctxTimeFor(6000, a)).toBeCloseTo(10.9);
  });
  it('없으면 currentTime과 지연', () => {
    const a = readAnchor({ currentTime: 10, outputLatency: 0.04 }, 5000);
    expect(ctxTimeFor(5500, a)).toBeCloseTo(10.46);
  });
  it('performanceTime이 0이면(아직 출력 전) 대체 경로', () => {
    const a = readAnchor({ currentTime: 2, baseLatency: 0.01, getOutputTimestamp: () => ({ contextTime: 0, performanceTime: 0 }) }, 100);
    expect(a.latencySec).toBe(0.01);
  });
  it('마디 시작', () => {
    expect(barStartMs(1000, 120, 4, 3)).toBe(1000 + 3 * 2000);
  });
});
```

```ts
// src/audio/engine/scheduler.test.ts
import { describe, expect, it } from 'vitest';
import { barsDue, JamScheduler, type ScheduledNote } from './scheduler';

const g = { originMs: 0, bpm: 120, meter: 4 }; // 마디 2000ms

describe('barsDue', () => {
  it('처음: 이미 시작한 마디는 건너뛰고 다음 마디', () => {
    expect(barsDue(500, g, null, 250)).toEqual([]);
    expect(barsDue(1800, g, null, 250)).toEqual([1]);
  });
  it('이어서: 예약한 다음 마디만', () => {
    expect(barsDue(3800, g, 1, 250)).toEqual([2]);
    expect(barsDue(3800, g, 2, 250)).toEqual([]);
  });
  it('오래 멈췄다 돌아오면 지난 마디는 건너뛴다', () => {
    expect(barsDue(9900, g, 1, 250)).toEqual([5]);
  });
});

describe('JamScheduler', () => {
  function setup() {
    const clock = { now: 1800 };
    const played: ScheduledNote[][] = [];
    const starts: number[] = [];
    let grid = { ...g };
    const s = new JamScheduler({
      perfNow: () => clock.now,
      anchor: () => ({ ctxTime: clock.now / 1000, perfMs: clock.now, latencySec: 0 }),
      grid: () => grid,
      render: () => [{ part: 'drums', beat: 1, dur: 0.5, midi: 36, vel: 0.8, drum: true, offsetSec: 0 }],
      play: (n) => played.push(n),
      onBarStart: (bar) => starts.push(bar),
    });
    return { s, clock, played, starts, setGrid: (x: typeof g) => (grid = x) };
  }
  it('마디 1을 예약: 1박 = 2.5초, 길이 0.25초', () => {
    const { s, played, starts } = setup();
    s.tick();
    expect(starts).toEqual([1]);
    expect(played[0][0].ctxTime).toBeCloseTo(2.5);
    expect(played[0][0].durSec).toBeCloseTo(0.25);
  });
  it('같은 마디를 두 번 예약하지 않는다', () => {
    const { s, played } = setup();
    s.tick();
    s.tick();
    expect(played.length).toBe(1);
  });
  it('격자가 바뀌면 새로 시작', () => {
    const { s, clock, starts, setGrid } = setup();
    s.tick();
    setGrid({ originMs: 3000, bpm: 90, meter: 4 });
    clock.now = 3000 + 2666.67 - 100;
    s.tick();
    expect(starts).toEqual([1, 1]);
  });
});
```

- [ ] 테스트 → 실패 → 구현 → 통과 → Commit `feat(audio): 오디오 시계와 미리 예약 스케줄러`

---

### Task 8: 믹서, 신스 백엔드, 소리 설정

**Files:** Create `src/audio/engine/mixer.ts`, `src/audio/engine/synthBackend.ts`, `src/audio/settings.ts`, `src/audio/settings.test.ts`, `src/audio/engine/mixer.test.ts`

**공통 백엔드 인터페이스** (`src/audio/engine/backend.ts`에 둔다)

```ts
export interface Backend {
  readonly kind: 'synth' | 'gm';
  /** 장르가 바뀌거나 시작할 때: 파트별 프로그램·드럼 킷 */
  setGenre(genre: GenreDef, ctxTime: number): void;
  play(notes: readonly ScheduledNote[]): void;
  /** 남은 예약과 울리는 음 끄기 */
  stopAll(): void;
}
```

**mixer.ts** — `createMixer(ctx: AudioContext): Mixer`

```ts
export const PART_GAIN: Record<Part, number> = { drums: 0.8, bass: 0.8, rhythm: 0.55, keys: 0.5, lead: 0.45, tap: 0.4 };
export const PART_LOWPASS_HZ: Record<Part, number> = { drums: 9000, bass: 2500, rhythm: 3500, keys: 5000, lead: 3200, tap: 4000 };
export const REVERB_SEND = 0.18;
export const REVERB_SEC = 1.8;
export interface Mixer {
  input(part: Part): AudioNode;   // 파트 입력(백엔드가 여기에 잇는다)
  setVolume(v: number): void;     // 0~1
  setMuted(m: boolean): void;
  setGenreGain(g: number): void;
}
```
신호: 파트 입력 GainNode(PART_GAIN) → BiquadFilter lowpass(PART_LOWPASS_HZ, Q 0.7) → 드라이 버스 + 리버브 센드(Gain REVERB_SEND → ConvolverNode, 임펄스 = 양 채널 흰 잡음 × exp(−t·6/REVERB_SEC), 길이 REVERB_SEC) → 장르 Gain → 컴프레서(threshold −18, knee 6, ratio 3, attack 0.01, release 0.25) → 리미터(DynamicsCompressor threshold −3, knee 0, ratio 20, attack 0.002, release 0.1) → 마스터 Gain(볼륨, 음소거면 0, 바꿀 때 0.05초 램프) → destination.
테스트(`mixer.test.ts`)는 상수만 본다: 모든 파트에 값이 있고, lead·rhythm 로우패스가 드럼보다 낮으며, PART_GAIN이 모두 1 이하.

**synthBackend.ts** — `createSynthBackend(ctx, mixer): Backend`. 음마다 노드를 만들어 `ctxTime`에 시작·`ctxTime + durSec`에 놓는다(릴리스 0.15초). 부드럽게:
- 킥(36): 사인 120→45 Hz 0.12초 내림, 감쇠 0.3초
- 스네어(38)·사이드스틱(37): 흰 잡음 → 밴드패스 1800 Hz, 감쇠 0.15초(사이드스틱 0.05초, 세기 ×0.6)
- 하이햇(42)·오픈(46)·라이드(51)·크래시(49): 흰 잡음 → 하이패스 6000 Hz → 로우패스 9000 Hz, 감쇠 0.05/0.3/0.4/1.0초
- 탐(45·48): 사인 음높이 110/160 Hz 내림, 감쇠 0.25초
- 베이스: 삼각파, 로우패스 900 Hz
- 리듬·리드: 톱니파 → 로우패스 1800 Hz(리드 2200), 어택 0.01·디케이 0.2·서스테인 0.5
- 키보드·탭: 삼각파 + 사인 한 옥타브 위(×0.3), 어택 0.02
- 잡음 버퍼는 한 번 만들어 재사용. 출력 = `mixer.input(part)`. 세기 → 게인 = vel².
- `stopAll`: 만든 소스 목록을 지금 끄고 비움(끝난 소스는 onended에서 목록에서 뺌).

**settings.ts**

```ts
export const AUDIO_KEY = 'band-master-audio';
export interface AudioSettings { volume: number; muted: boolean }
export const DEFAULT_AUDIO: AudioSettings = { volume: 0.6, muted: false };
export function loadAudioSettings(storage: Storage): AudioSettings; // 깨졌거나 없거나 저장소 오류면 기본값, volume은 0~1로 자름
export function saveAudioSettings(storage: Storage, s: AudioSettings): void; // 오류는 무시
```

```ts
// src/audio/settings.test.ts
import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../test/memoryStorage';
import { AUDIO_KEY, DEFAULT_AUDIO, loadAudioSettings, saveAudioSettings } from './settings';

describe('소리 설정', () => {
  it('없으면 기본값', () => {
    expect(loadAudioSettings(memoryStorage())).toEqual(DEFAULT_AUDIO);
  });
  it('저장한 것을 읽는다', () => {
    const st = memoryStorage();
    saveAudioSettings(st, { volume: 0.3, muted: true });
    expect(loadAudioSettings(st)).toEqual({ volume: 0.3, muted: true });
  });
  it('깨진 값은 기본값, 볼륨은 0~1로', () => {
    const st = memoryStorage();
    st.setItem(AUDIO_KEY, '{깨짐');
    expect(loadAudioSettings(st)).toEqual(DEFAULT_AUDIO);
    st.setItem(AUDIO_KEY, JSON.stringify({ volume: 7, muted: 'x' }));
    expect(loadAudioSettings(st)).toEqual({ volume: 1, muted: false });
  });
  it('저장소 오류는 조용히', () => {
    const bad = { ...memoryStorage(), getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } } as Storage;
    expect(loadAudioSettings(bad)).toEqual(DEFAULT_AUDIO);
    expect(() => saveAudioSettings(bad, DEFAULT_AUDIO)).not.toThrow();
  });
});
```

- [ ] 테스트 → 실패 → 구현 → 통과 → Commit `feat(audio): 믹서·신스 백엔드·소리 설정`

---

### Task 9: 사운드폰트와 SF2 백엔드

**Files:**
- Create: `scripts/make-sf2.mjs`, `public/soundfont/band-master.sf2`(스크립트 출력), `public/soundfont/GeneralUser-GS-LICENSE.txt`(`C:\dev\guitar-improv-quest\public\soundfont\GeneralUser-GS-LICENSE.txt` 복사), `src/audio/engine/gmQueue.ts`·`gmQueue.test.ts`·`gmWorklet.ts`(이식), `src/audio/engine/gmMap.ts`·`gmMap.test.ts`, `src/audio/engine/gmBackend.ts`, `docs/sound-credits.md`
- Modify: `package.json`(dependencies에 `"spessasynth_core": "4.4.15"`)

**이식 원본**(같은 PC의 다른 저장소, 읽기만): `C:\dev\guitar-improv-quest\src\audio\instruments\gmQueue.ts`, `gmQueue.test.ts`, `gmWorklet.ts`, `gmSynth.ts`, `C:\dev\guitar-improv-quest\scripts\make-backing-sf2.mjs`.
- `gmQueue.ts`·`gmQueue.test.ts`: 그대로 복사(주석의 "백킹" 표현만 "잼"으로).
- `gmWorklet.ts`: 그대로 복사하되 `registerProcessor('bm-gm', …)`, 사운드뱅크 이름 `'bm'`, 기본 outputs 6.
- `make-sf2.mjs`: make-backing-sf2.mjs를 바탕으로, 출력 기본값 `public/soundfont/band-master.sf2`, 남기는 것:
  - 멜로디(프로그램: [낮은 음, 높은 음]): 0 [36, 96] 피아노 · 4 [36, 96] 일렉 피아노 · 16 [36, 96] 오르간 · 27 [40, 88] 클린 기타 · 29 [40, 88] 오버드라이브 기타 · 30 [40, 88] 디스토션 기타(계획 4 메탈) · 32 [28, 60] 어쿠스틱 베이스 · 33 [28, 60] 핑거 베이스 · 34 [28, 60] 피크 베이스 · 89 [36, 96] 따뜻한 패드
  - 드럼 킷 0 Standard · 32 Jazz · 40 Brush, 음 [35~51, 53]
  - 원본: `C:\dev\guitar-pdf-player\public\sounds\GeneralUser-GS.sf2`(개인 경로 — 스크립트 인자로만 받고 저장소에 적지 않는다. docs/sound-credits.md에는 "GeneralUser GS v2.0.3 원본 파일"이라고만 적는다)
  - 실행: `node scripts/make-sf2.mjs "<원본 경로>"`. 8 MB를 넘으면 테디스토션(30)과 피크 베이스(34)의 음역을 줄여 다시(그래도 넘으면 BLOCKED로 보고).

**gmMap.ts**

```ts
export const GM_BANK_PATH = 'soundfont/band-master.sf2';
export const GM_BANK_MAX_BYTES = 8 * 1024 * 1024;
/** 워크릿 출력 순서 = 파트 */
export const GM_PARTS: readonly Part[] = ['drums', 'bass', 'rhythm', 'keys', 'lead', 'tap'];
export const GM_KIT_PROGRAM: Record<DrumKit, number> = { standard: 0, jazz: 32, brush: 40 };
/** 탭 소리 프로그램: 일렉 피아노 */
export const TAP_PROGRAM = 4;
export const GM_REVERB_SEND = 20;
/** make-sf2.mjs와 같아야 한다(테스트가 스크립트 글을 읽어 확인) */
export const GM_MELODIC: Record<number, readonly [number, number]>;
export const GM_DRUM_KITS: readonly number[];
export const GM_DRUM_NOTES: readonly number[];
/** 파트 → 채널: 드럼 9, 그 밖 0. 탭의 드럼 소리(사이드스틱)는 탭 출력의 채널 9 */
export function gmChannel(part: Part, drum: boolean): number;
/** ScheduledNote → GmEvent(on/off), id는 nextId()로 */
export function toGmEvents(handle: number, notes: readonly ScheduledNote[], nextId: () => number): GmEvent[];
/** 장르 → 파트별 program·CC7(100)·CC91(GM_REVERB_SEND) 설정 이벤트(시각 ctxTime) */
export function genreSetupEvents(handle: number, genre: GenreDef, ctxTime: number): GmEvent[];
export function gmVelocity(v: number): number; // 0~1 → 1~127, 반올림, 범위 자름
```

**gmMap.test.ts** (node 환경 — 파일을 읽는다)

```ts
// @vitest-environment node
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GENRES, GENRE_IDS } from '../../content/genres';
import { GM_BANK_MAX_BYTES, GM_DRUM_KITS, GM_DRUM_NOTES, GM_MELODIC, gmChannel, gmVelocity, toGmEvents } from './gmMap';

describe('gmMap', () => {
  it('사운드폰트는 8 MB 이하', () => {
    expect(statSync('public/soundfont/band-master.sf2').size).toBeLessThanOrEqual(GM_BANK_MAX_BYTES);
  });
  it('스크립트 목록과 같다', () => {
    const src = readFileSync('scripts/make-sf2.mjs', 'utf8');
    for (const p of Object.keys(GM_MELODIC)) expect(src).toContain(`${p}: [`);
    for (const k of GM_DRUM_KITS) expect(src).toMatch(new RegExp(`DRUM_KITS = \\[[^\\]]*\\b${k}\\b`));
    expect(GM_DRUM_NOTES).toContain(49);
  });
  it('장르가 쓰는 프로그램은 모두 묶음에 있다', () => {
    for (const g of GENRE_IDS) for (const p of Object.values(GENRES[g].programs)) expect(GM_MELODIC[p]).toBeDefined();
  });
  it('채널과 세기', () => {
    expect(gmChannel('drums', true)).toBe(9);
    expect(gmChannel('bass', false)).toBe(0);
    expect(gmChannel('tap', true)).toBe(9);
    expect(gmVelocity(0)).toBe(1);
    expect(gmVelocity(1)).toBe(127);
    expect(gmVelocity(0.5)).toBe(64);
  });
  it('음 하나 → 켜기·끄기 한 쌍', () => {
    let id = 0;
    const ev = toGmEvents(1, [{ part: 'bass', ctxTime: 2, durSec: 0.5, midi: 40, vel: 0.8, drum: false }], () => ++id);
    expect(ev.map((e) => [e.type, e.time, e.a, e.part])).toEqual([
      ['on', 2, 40, 1],
      ['off', 2.5, 40, 1],
    ]);
    expect(ev[0].id).toBe(ev[1].id);
  });
});
```

**gmBackend.ts** — `createGmBackend(ctx, mixer, deps?): { backend: Backend; ready: Promise<void> }`. gmSynth.ts의 구조(사운드폰트 받기 → 워크릿 노드 → init/ready → 이벤트 보내기)를 따른다. 단순화:
- 받기: `fetch(import.meta.env.BASE_URL + GM_BANK_PATH)`, 실패하면 ready가 reject(호출자가 신스로 계속).
- 워크릿: `import workletUrl from './gmWorklet.ts?worker&url'`, `ctx.audioWorklet.addModule(workletUrl)`, `new AudioWorkletNode(ctx, 'bm-gm', { numberOfInputs: 0, numberOfOutputs: GM_PARTS.length, outputChannelCount: GM_PARTS.map(() => 2), processorOptions: { outputs: GM_PARTS.length } })`, 출력 i → `mixer.input(GM_PARTS[i])`.
- ready까지 15초 넘으면 reject.
- `setGenre`·`play`는 `{ type: 'events', events }`로 보낸다. `stopAll`은 `{ type: 'cancel', handle }`(handle = 이 백엔드의 고정 번호 1).

**docs/sound-credits.md**: GeneralUser GS v2.0.3(S. Christian Collins, https://www.schristiancollins.com, GeneralUser GS License v2.0 — 원문 public/soundfont/GeneralUser-GS-LICENSE.txt), spessasynth_core 4.4.15(Apache-2.0), 남긴 프리셋 목록, 크기, 만드는 법(`node scripts/make-sf2.mjs <원본>`).

- [ ] `npm install spessasynth_core@4.4.15 --save-exact`
- [ ] 스크립트 작성·실행 → sf2 생성(크기 출력 확인)
- [ ] gmQueue 이식(테스트 그대로 통과), gmMap 테스트 → 구현 → 통과, gmBackend 구현
- [ ] `npm run build` 통과(워크릿 묶음이 따로 생기는지 dist/assets에서 확인)
- [ ] Commit `feat(audio): 사운드폰트(GeneralUser GS 일부)와 SF2 백엔드`

---

### Task 10: 오디오 컨트롤러와 화면

**Files:**
- Create: `src/audio/controller.ts`, `src/audio/controller.test.ts`, `src/ui/AudioContext.tsx`
- Modify: `src/main.tsx`, `src/ui/BeatPad.tsx`, `src/ui/TopBar.tsx`, `src/ui/SettingsPanel.tsx`, `src/ui/DevPanel.tsx`, `src/ui/App.test.tsx`, `src/ui/game.ts`(이벤트 알림)

**Game 이벤트**: `Game`에 `onEvent(fn: (e: GameEvent) => void): () => void` 추가. `GameEvent = { type: 'tap'; result: TapResult } | { type: 'purchase' } | { type: 'songComplete' }`. tap(센 것만)·buyInstrument/buyUpgrade(상태가 바뀐 경우만)·completeSong(바뀐 경우만)에서 알린다. game.test에 세 가지 알림 테스트.

**controller.ts**

```ts
export interface AudioDeps {
  createContext(): AudioContext;
  storage: Storage;
  /** 테스트에서 바꿔 넣는다 */
  createMixer?(ctx: AudioContext): Mixer;
  createSynth?(ctx: AudioContext, mixer: Mixer): Backend;
  createGm?(ctx: AudioContext, mixer: Mixer): { backend: Backend; ready: Promise<void> };
}
export class AudioController {
  constructor(game: Game, deps: AudioDeps);
  /** 사용자 동작(패드 누르기·음소거 해제) 안에서 부른다. 처음이면 컨텍스트·믹서·신스 백엔드·스케줄러를 만들고 시작, SF2를 받기 시작. 이미 시작했으면 resume만 */
  unlock(): void;
  readonly started: boolean;
  get settings(): AudioSettings;
  setVolume(v: number): void;
  setMuted(m: boolean): void;
  /** 개발 도구: 장르 강제(계획 3 전 블루스 듣기용). null이면 게임 상태대로 */
  setDevGenre(g: GenreId | null): void;
  readonly backendKind: 'none' | 'synth' | 'gm';
}
```
동작:
- 스케줄러 deps: grid = Game 스냅숏의 `beatOriginMs`·`state.song.bpm`·`state.song.meter`; render(bar) = `renderBar(jamSpec(state, devGenre ? { genre: devGenre } : undefined), bar)`; play → 현재 백엔드.
- onBarStart: (1) 장르가 바뀌었거나 백엔드가 바뀌었으면 `backend.setGenre(GENRES[genre], ctxTime)`, 믹서 `setGenreGain`. (2) SF2가 준비됐고 아직 신스면 이 마디부터 GM으로 바꾸고(신스는 `stopAll` 하지 않음 — 앞 마디 음이 자연스럽게 끝나게) setGenre.
- 탭 소리(Game 'tap' 이벤트): 지금(`ctx.currentTime + 0.005`) 탭 파트에 사이드스틱(37, drum, 세기 정박 0.45 / 아니면 0.3, 0.1초). 정박이면 지금 코드의 근음을 `nearestMidi(root, 72)`로 세기 0.35, 0.4초 더.
- 구매('purchase'): 다음 박(격자 기준)에 키보드 파트 대신 탭 파트로 지금 코드의 5도음(`nearestMidi((root+7)%12, 76)`) 세기 0.3, 0.5초.
- 곡 완성('songComplete'): 스케줄러는 격자 변경으로 알아서 새로 시작. 현재 백엔드 `stopAll`(앞 곡 꼬리 정리).
- 설정: 생성 시 `loadAudioSettings`, 바꿀 때 저장, 믹서에 반영. 음소거 상태여도 스케줄러는 돈다(다시 켤 때 바로 이어짐).
- 탭이 안 보일 때(`document.hidden`) 스케줄러 lookahead를 `HIDDEN_LOOKAHEAD_MS = 1500`으로 늘린다(브라우저가 숨은 탭의 타이머를 1초 간격까지 늦출 수 있어서. 소리가 나는 탭은 대개 늦추지 않지만 안전하게). 잼은 계속 돈다(결정 기록 12).

**controller.test.ts**(jsdom, 오디오는 가짜): 가짜 ctx(`currentTime`, `resume()`, `getOutputTimestamp`), 가짜 믹서·백엔드(받은 음을 배열에 모음), 가짜 GM(ready를 직접 resolve)으로:
1. unlock 전에는 아무것도 안 만든다. unlock하면 ctx 1개·스케줄러 시작(backendKind 'synth').
2. 드럼 1대 상태에서 스케줄러 tick → 신스 백엔드가 드럼 음을 받는다(스케줄러는 `vi.useFakeTimers()`로 TICK_MS 진행).
3. GM ready resolve 뒤 다음 마디부터 GM 백엔드가 음을 받고 backendKind 'gm'.
4. 탭 이벤트 → 탭 파트 음 1~2개.
5. setMuted(true) → 믹서 setMuted(true), 설정 저장됨.
6. setDevGenre('blues') → 다음 마디 setGenre에 블루스.

**화면**
- `AudioContext.tsx`: `AudioProvider`(값 = AudioController | null), `useAudio()`.
- `BeatPad`: 패드 pointerdown·키보드·onClick 탭 경로 모두에서 `audio?.unlock()`을 먼저 부른다(사용자 동작 안이어야 소리가 시작됨).
- `TopBar`: 오른쪽에 소리 버튼 하나 — 음소거면 "🔇 소리 켜기", 아니면 "🔊 소리 끄기"(aria-label "소리 끄기"/"소리 켜기"). 누르면 `audio.unlock()` 후 `setMuted(!muted)`. 아직 시작 전이면 안내 툴팁 title "패드를 누르면 잼이 시작됩니다".
- `SettingsPanel`: "소리" 절 — 음소거 체크박스(label "음소거"), 볼륨 슬라이더(label "볼륨", 0~100), 지금 소리 종류 표시("실제 악기" / "가벼운 신스(실제 악기 불러오는 중)" / "아직 시작 안 함"). "출처" 절 — GeneralUser GS(S. Christian Collins), spessasynth_core(Apache-2.0) 한 줄씩.
- `DevPanel`: "잼 장르" 선택(게임대로 / 락 / 블루스) → `setDevGenre`.
- `main.tsx`: `const audio = new AudioController(game, { createContext: () => new AudioContext(), storage: openStorage(() => window.localStorage) })`, `<AudioProvider value={audio}>`. HMR dispose에서 audio 정리(`audio.dispose()` — 스케줄러 stop, ctx close)도 추가.
- `App.test.tsx`: 기존 테스트는 AudioProvider 없이(값 null) 그대로 통과해야 한다. 소리 버튼은 audio가 null이면 숨긴다. 새 테스트: 가짜 AudioController(필요한 메서드만 가진 객체)를 넣고 패드를 누르면 unlock이 불린다, 설정의 음소거 체크 → setMuted(true).

- [ ] 테스트 → 실패 → 구현 → 통과, `npm run build` 통과 → Commit `feat(audio): 잼 컨트롤러와 소리 화면`

---

### Task 11: 문서

**Files:** Modify `docs/HANDOFF.md`, `docs/decisions.md`, `CLAUDE.md`

- HANDOFF "1. 지금 상태"에 계획 2 완료 항목: 배경 잼(락·블루스, 단계 1~5, 형식 벌스·코러스·브레이크), SF2 실제 악기(받는 동안 신스), BGM 규칙, 탭·구매 소리, 음소거·볼륨, 개발 도구 잼 장르. "귀로 아직 안 들어 봄 — 사용자 청취 필요"를 굵게. 다음 할 일 1번을 계획 3으로.
- decisions.md에 추가(번호는 그때 표의 다음 빈 번호부터 차례로 — 아래 번호는 예시):
  - 11: Tone.js 대신 WebAudio 직접 + 자체 스케줄러 — 게임 박자 격자(performance.now)와 오디오 시각을 직접 맞추려고, 의존성도 줄임
  - 12: 탭이 안 보여도 잼은 계속, 숨은 탭에서는 1.5초 앞까지 미리 예약
  - 13: 락·블루스의 악기 음색·패턴·믹스 값은 Claude가 정한 첫 값(계획 2 Task 5·8) — 청취 후 조정
  - 14: 탭 소리 = 사이드스틱 + 정박이면 코드 근음(일렉 피아노), 구매 소리 = 다음 박에 5도음 하나
  - 15: 세이브 코드 가져오기도 더 새 버전 세이브는 덮어쓰지 않음(계획 1)
  - (10은 Task 0에서 이미 기록: 패드 박마다 1회·박자 밖 ×0.25)
- CLAUDE.md 코드 지도에 `src/music`, `src/audio/jam`, `src/audio/engine`, `src/audio/controller.ts`, 문서에 `docs/sound-credits.md`.

- [ ] Commit `docs: 계획 2 인수인계·결정 기록`

---

## 자체 점검 (계획 작성 시)

- 설계서 3장: 3.1 BGM 원칙 → Task 6 bgm.ts·Task 8 믹서(로우패스·세기 상한·컴프레서·리미터·장르 음량), 3.2 질리지 않게 → Task 6(형식·필·크래시·리드 쉬는 마디·흔들기), 3.3 곡의 틀 → Task 3(진행 tier·키·템포는 기존 songBpm), 3.4 레이어 → Task 4·5, 3.5 소리 → Task 8·9·10
- 7장 미리 준비: 곡 박자표 → Task 1, 패턴은 데이터·음색 공통 → Task 4·5·8
- 펑크·메탈·재즈 패턴은 계획 4, 장르 선택·숙련도는 계획 3(이 계획은 장르 'rock' 고정 + 개발 도구 override, 숙련도 0)
