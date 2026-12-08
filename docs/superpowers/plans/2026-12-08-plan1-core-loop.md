# Band Master 계획 1 — 핵심 루프 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 소리 없이 끝까지 도는 첫 판 — 박자 패드, 악기 5종, 업그레이드, 곡 완성(프레스티지 1층), 저장·백업·세이브 코드·오프라인 진행, 화면, 첫 곡 밸런스 시뮬레이터, GitHub Pages 배포 설정.

**Architecture:** `src/core`는 React·브라우저·소리를 모르는 순수 함수(상태 → 새 상태). `src/content`는 숫자 표. `src/save`는 직렬화·저장소·오프라인. `src/ui/game.ts`의 `Game` 클래스가 루프(50ms)·자동 저장을 맡고, React는 `useSyncExternalStore`로 스냅숏을 읽는다. `src/sim`은 `core`만으로 가상 플레이어를 돌린다.

**Tech Stack:** Vite 8, React 19, TypeScript 7, Vitest 5 + Testing Library + jsdom, break_infinity.js 2.2

**설계서:** `docs/superpowers/specs/2026-12-08-band-master-design.md`

## 전체 계획 지도

| 계획 | 내용 |
|---|---|
| **1 (이 문서)** | 뼈대·핵심 루프·저장·화면(소리 없음)·첫 곡 시뮬레이터·배포 설정 |
| 2 | 배경 잼: 오디오 시계 통합, `jamSpec`, 패턴 생성(락·블루스), 신스 대체, SF2 제작·재생, 믹서·BGM 원칙, 패드 소리, 음소거·볼륨 |
| 3 | 진행 시스템: 작곡 트리, 곡 마일스톤(선곡·루퍼·매니저·업그레이드 자동 구매), 선곡·장르 5개·숙련도, 앨범·팬·페달, 자동 곡 완성, 오프라인 한도 확장, 엔딩 |
| 4 | 펑크·메탈·재즈 패턴, 틈틈이 확인형 시뮬레이터 확장(첫 앨범 3~4일, 엔딩 1~2주), 전체 숫자 조정 |

## 파일 지도

```
band-master/
├─ package.json, tsconfig.json, vite.config.ts, index.html
├─ .github/workflows/deploy.yml        테스트 + 빌드 + Pages 배포
└─ src/
   ├─ main.tsx                         Game 만들고 start, React 렌더
   ├─ styles.css
   ├─ test/setup.ts, test/memoryStorage.ts
   ├─ content/
   │  ├─ instruments.ts                악기 5종, 보유 마일스톤, 시너지
   │  ├─ upgrades.ts                   1회성 업그레이드 15개
   │  ├─ songs.ts                      첫 곡 목표, 판정 창, 곡별 템포
   │  └─ content.test.ts
   ├─ core/
   │  ├─ num.ts                        Decimal 도우미, 숫자 표기
   │  ├─ state.ts                      GameState, 초기 상태, addNotes, 유한성 검사
   │  ├─ effects.ts                    산 업그레이드 효과 합치기
   │  ├─ production.ts                 악기 배율·초당 생산
   │  ├─ buy.ts                        가격, 보이기 규칙, 구매
   │  ├─ beat.ts                       박자 격자 계산
   │  ├─ tap.ts                        패드 판정·콤보·획득
   │  ├─ tick.ts                       시간 흐름
   │  └─ song.ts                       곡 목표·작곡 포인트·곡 완성
   ├─ save/
   │  ├─ serialize.ts                  JSON ↔ GameState, 버전 변환
   │  ├─ storage.ts                    localStorage 저장·백업·불러오기
   │  ├─ code.ts                       세이브 코드 내보내기·가져오기
   │  └─ offline.ts                    오프라인 진행
   ├─ ui/
   │  ├─ game.ts                       Game: 루프·행동·자동 저장·스냅숏
   │  ├─ GameContext.tsx               GameProvider, useGame
   │  ├─ format.ts                     시간 표기
   │  ├─ App.tsx                       배치·탭
   │  ├─ TopBar.tsx, BeatPad.tsx, SongPanel.tsx
   │  ├─ InstrumentList.tsx, UpgradeList.tsx, SettingsPanel.tsx
   │  └─ Notices.tsx, DevPanel.tsx
   └─ sim/
      ├─ bot.ts                        가상 플레이어
      └─ firstSong.test.ts             첫 곡 분량 테스트(조정 기준 출력)
```

각 파일 맨 위에 한국어 주석으로 무엇을 하는지 적는다.

---

### Task 1: 프로젝트 뼈대

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/test/setup.ts`, `src/test/memoryStorage.ts`

- [ ] **Step 1: `package.json`**

```json
{
  "name": "band-master",
  "private": true,
  "version": "0.0.1",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "sim": "vitest run src/sim --reporter=verbose"
  },
  "dependencies": {
    "break_infinity.js": "^2.2.0",
    "react": "^19.3.1",
    "react-dom": "^19.3.1"
  },
  "devDependencies": {
    "@testing-library/dom": "^10.4.2",
    "@testing-library/jest-dom": "^8.0.0",
    "@testing-library/react": "^16.3.3",
    "@testing-library/user-event": "^14.6.13",
    "@types/node": "^26.6.6",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.3.0",
    "jsdom": "^31.0.1",
    "typescript": "^7.0.2",
    "vite": "^8.3.8",
    "vitest": "^5.1.1"
  }
}
```

- [ ] **Step 2: `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "types": ["vite/client", "node"]
  },
  "include": ["src", "vite.config.ts"]
}
```

- [ ] **Step 3: `vite.config.ts`**

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages 주소: https://songminhyeong1-sys.github.io/band-master/
export default defineConfig({
  base: '/band-master/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
  },
});
```

- [ ] **Step 4: `index.html`**

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="description" content="악기를 모아 밴드를 키우는 음악 방치형 게임" />
    <title>Band Master</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 5: `src/main.tsx` (임시 화면, Task 15에서 바꾼다)**

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <h1>Band Master</h1>
  </StrictMode>,
);
```

- [ ] **Step 6: `src/test/setup.ts`**

```ts
/**
 * Vitest 공용 설정. 화면 테스트 뒤 DOM과 localStorage를 비운다.
 * node 환경 파일(// @vitest-environment node)에서도 돈다 — Node의 localStorage는 설정에 따라 던질 수 있어 try로 감싼다.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  if (typeof document === 'undefined') return;
  try {
    localStorage.clear();
  } catch {
    // 저장소가 없는 환경
  }
});
```

- [ ] **Step 7: `src/test/memoryStorage.ts`**

```ts
/** 테스트용 메모리 저장소(Storage 인터페이스). 브라우저 localStorage 대신 넘긴다 */
export function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k: string) => m.get(k) ?? null,
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => {
      m.delete(k);
    },
    setItem: (k: string, v: string) => {
      m.set(k, String(v));
    },
  };
}
```

- [ ] **Step 8: 설치와 확인**

Run: `npm install`
Expected: 오류 없이 끝남, `node_modules/` 생김(`.gitignore`에 이미 있음)

Run: `npx vitest run --passWithNoTests`
Expected: `No test files found, exiting with code 0`

Run: `npm run build`
Expected: `dist/` 생성, 오류 없음

- [ ] **Step 9: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts index.html src
git commit -m "chore: Vite + React + TS + Vitest 뼈대"
```

---

### Task 2: 숫자 도우미

**Files:**
- Create: `src/core/num.ts`
- Test: `src/core/num.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, expect, it } from 'vitest';
import { D, formatNum, isFiniteD } from './num';

describe('formatNum', () => {
  it.each([
    [0, '0'],
    [0.5, '0.5'],
    [12, '12'],
    [12.34, '12.3'],
    [999.99, '999.9'],
    [1234.7, '1,234'],
    [999999, '999,999'],
    [1e6, '1.00e6'],
    ['1.239e45', '1.23e45'],
    ['9.999e9', '9.99e9'],
  ])('%s → %s', (v, out) => {
    expect(formatNum(D(v))).toBe(out);
  });

  it('NaN·무한대는 ?', () => {
    expect(formatNum(D(NaN))).toBe('?');
    expect(formatNum(D(Infinity))).toBe('?');
  });
});

describe('isFiniteD', () => {
  it('보통 숫자는 참', () => {
    expect(isFiniteD(D(0))).toBe(true);
    expect(isFiniteD(D('1e500'))).toBe(true);
  });
  it('NaN·무한대는 거짓', () => {
    expect(isFiniteD(D(NaN))).toBe(false);
    expect(isFiniteD(D(Infinity))).toBe(false);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/core/num.test.ts`
Expected: FAIL — `Failed to resolve import "./num"`

- [ ] **Step 3: 구현 `src/core/num.ts`**

```ts
/**
 * 큰 숫자(break_infinity.js Decimal) 도우미와 화면 표기.
 * 음표·포인트처럼 1e308을 넘을 수 있는 양은 Decimal, 배율처럼 작은 값은 number를 쓴다.
 * 주의: break_infinity의 무한대는 exponent 9e15로, 0으로 나누기는 0으로 나온다 — 0으로 나누지 않는다.
 */
import Decimal, { type DecimalSource } from 'break_infinity.js';

export { Decimal };

export function D(v: DecimalSource): Decimal {
  return new Decimal(v);
}

/** NaN·무한대가 아닌지 */
export function isFiniteD(d: Decimal): boolean {
  return Number.isFinite(d.mantissa) && Number.isFinite(d.exponent) && Math.abs(d.exponent) < 9e15;
}

/** 1,000 미만: 소수 한 자리(내림) · 1,000,000 미만: 쉼표 · 그 이상: 1.23e45(내림) */
export function formatNum(d: Decimal): string {
  if (!isFiniteD(d)) return '?';
  if (d.lt(1000)) return String(Math.floor(d.toNumber() * 10 + 1e-9) / 10);
  if (d.lt(1e6)) return Math.floor(d.toNumber()).toLocaleString('en-US');
  const m = Math.floor(d.mantissa * 100 + 1e-9) / 100;
  return `${m.toFixed(2)}e${d.exponent}`;
}
```

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/core/num.test.ts`
Expected: PASS (13 tests)

- [ ] **Step 5: Commit**

```bash
git add src/core/num.ts src/core/num.test.ts
git commit -m "feat(core): 큰 숫자 도우미와 숫자 표기"
```

---

### Task 3: 콘텐츠 표

**Files:**
- Create: `src/content/instruments.ts`, `src/content/upgrades.ts`, `src/content/songs.ts`
- Test: `src/content/content.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, expect, it } from 'vitest';
import { INSTRUMENTS, INSTRUMENT_IDS, OWNED_MILESTONES, SYNERGIES } from './instruments';
import { ROCK_BPM_MAX, ROCK_BPM_MIN, songBpm } from './songs';
import { UPGRADES, upgradeDef } from './upgrades';

describe('악기 표', () => {
  it('id가 겹치지 않고 5종', () => {
    expect(new Set(INSTRUMENT_IDS).size).toBe(5);
  });
  it('뒤 악기일수록 비싸고 많이 만든다', () => {
    for (let i = 1; i < INSTRUMENTS.length; i++) {
      expect(INSTRUMENTS[i].baseCost).toBeGreaterThan(INSTRUMENTS[i - 1].baseCost);
      expect(INSTRUMENTS[i].baseRate).toBeGreaterThan(INSTRUMENTS[i - 1].baseRate);
    }
  });
  it('마일스톤은 오름차순', () => {
    expect([...OWNED_MILESTONES].sort((a, b) => a - b)).toEqual(OWNED_MILESTONES);
  });
  it('시너지 every는 1 이상', () => {
    for (const s of SYNERGIES) expect(s.every).toBeGreaterThanOrEqual(1);
  });
});

describe('업그레이드 표', () => {
  it('id가 겹치지 않는다', () => {
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(UPGRADES.length);
  });
  it('악기 배율 업그레이드는 그 악기 보유 조건이 있다', () => {
    for (const u of UPGRADES) {
      if (u.effect.kind === 'instrumentMult') expect(u.requires?.instrument).toBe(u.effect.target);
    }
  });
  it('upgradeDef로 찾는다', () => {
    expect(upgradeDef('pad-1')?.name).toBe('메트로놈 연습');
    expect(upgradeDef('없음')).toBeUndefined();
  });
});

describe('곡 템포', () => {
  it('락 범위 안이고 곡 번호마다 같다', () => {
    for (let i = 0; i < 100; i++) {
      expect(songBpm(i)).toBeGreaterThanOrEqual(ROCK_BPM_MIN);
      expect(songBpm(i)).toBeLessThanOrEqual(ROCK_BPM_MAX);
      expect(songBpm(i)).toBe(songBpm(i));
    }
    expect(songBpm(0)).toBe(90);
    expect(songBpm(1)).toBe(97);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/content`
Expected: FAIL — `Failed to resolve import "./instruments"`

- [ ] **Step 3: `src/content/instruments.ts`**

```ts
/**
 * 악기(생산자) 표. 숫자는 초기값이다 — 밸런스 시뮬레이터(src/sim)로 조정한다.
 */
export type InstrumentId = 'drums' | 'bass' | 'rhythm' | 'keys' | 'lead';

export interface InstrumentDef {
  id: InstrumentId;
  name: string;
  /** 첫 대 가격(♪). n대째 가격 = baseCost × costGrowth^보유 수(올림) */
  baseCost: number;
  costGrowth: number;
  /** 한 대가 1초에 만드는 음표 */
  baseRate: number;
}

export const INSTRUMENTS: readonly InstrumentDef[] = [
  { id: 'drums', name: '드럼', baseCost: 15, costGrowth: 1.15, baseRate: 0.5 },
  { id: 'bass', name: '베이스', baseCost: 200, costGrowth: 1.16, baseRate: 4 },
  { id: 'rhythm', name: '리듬기타', baseCost: 3000, costGrowth: 1.17, baseRate: 30 },
  { id: 'keys', name: '키보드', baseCost: 50_000, costGrowth: 1.18, baseRate: 250 },
  { id: 'lead', name: '리드기타', baseCost: 1_000_000, costGrowth: 1.2, baseRate: 2500 },
];

export const INSTRUMENT_IDS: readonly InstrumentId[] = INSTRUMENTS.map((i) => i.id);

export function instrumentDef(id: InstrumentId): InstrumentDef {
  return INSTRUMENTS.find((i) => i.id === id)!;
}

/** 같은 악기를 이만큼 가지면 그 악기 생산 ×2 (넘은 기준마다) */
export const OWNED_MILESTONES: readonly number[] = [25, 50, 100, 200];

export interface SynergyDef {
  target: InstrumentId;
  /** 'all' = 밴드 전체 악기 수 */
  source: InstrumentId | 'all';
  bonus: number;
  every: number;
}

/** target 생산 × (1 + bonus × floor(source 수 / every) × 시너지 강화 배율) */
export const SYNERGIES: readonly SynergyDef[] = [
  { target: 'drums', source: 'bass', bonus: 0.03, every: 1 },
  { target: 'bass', source: 'drums', bonus: 0.01, every: 1 },
  { target: 'rhythm', source: 'keys', bonus: 0.03, every: 1 },
  { target: 'keys', source: 'rhythm', bonus: 0.01, every: 1 },
  { target: 'lead', source: 'all', bonus: 0.05, every: 10 },
];
```

- [ ] **Step 4: `src/content/upgrades.ts`**

```ts
/**
 * 1회성 업그레이드 표(음표로 사고, 곡 완성 때 초기화). 숫자는 초기값.
 */
import type { InstrumentId } from './instruments';

export type UpgradeEffect =
  | { kind: 'instrumentMult'; target: InstrumentId; mult: number }
  /** 패드를 누를 때 초당 생산 × share 만큼 더 얻음 */
  | { kind: 'padShare'; share: number }
  /** 시너지 보너스 × mult */
  | { kind: 'synergyBoost'; mult: number }
  /** 정박 판정 창(±ms) */
  | { kind: 'beatWindow'; ms: number };

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  effect: UpgradeEffect;
  requires?: { instrument: InstrumentId; owned: number };
}

export const UPGRADES: readonly UpgradeDef[] = [
  { id: 'drums-x2', name: '새 드럼 스틱', desc: '드럼 생산 ×2', cost: 100, effect: { kind: 'instrumentMult', target: 'drums', mult: 2 }, requires: { instrument: 'drums', owned: 10 } },
  { id: 'drums-x3', name: '더블 페달', desc: '드럼 생산 ×3', cost: 5_000, effect: { kind: 'instrumentMult', target: 'drums', mult: 3 }, requires: { instrument: 'drums', owned: 25 } },
  { id: 'bass-x2', name: '플랫와운드 줄', desc: '베이스 생산 ×2', cost: 1_500, effect: { kind: 'instrumentMult', target: 'bass', mult: 2 }, requires: { instrument: 'bass', owned: 10 } },
  { id: 'bass-x3', name: '베이스 앰프', desc: '베이스 생산 ×3', cost: 75_000, effect: { kind: 'instrumentMult', target: 'bass', mult: 3 }, requires: { instrument: 'bass', owned: 25 } },
  { id: 'rhythm-x2', name: '새 피크', desc: '리듬기타 생산 ×2', cost: 25_000, effect: { kind: 'instrumentMult', target: 'rhythm', mult: 2 }, requires: { instrument: 'rhythm', owned: 10 } },
  { id: 'rhythm-x3', name: '튜브 앰프', desc: '리듬기타 생산 ×3', cost: 1_200_000, effect: { kind: 'instrumentMult', target: 'rhythm', mult: 3 }, requires: { instrument: 'rhythm', owned: 25 } },
  { id: 'keys-x2', name: '서스테인 페달', desc: '키보드 생산 ×2', cost: 400_000, effect: { kind: 'instrumentMult', target: 'keys', mult: 2 }, requires: { instrument: 'keys', owned: 10 } },
  { id: 'keys-x3', name: '빈티지 신스', desc: '키보드 생산 ×3', cost: 20_000_000, effect: { kind: 'instrumentMult', target: 'keys', mult: 3 }, requires: { instrument: 'keys', owned: 25 } },
  { id: 'lead-x2', name: '와우 페달', desc: '리드기타 생산 ×2', cost: 8_000_000, effect: { kind: 'instrumentMult', target: 'lead', mult: 2 }, requires: { instrument: 'lead', owned: 10 } },
  { id: 'lead-x3', name: '시그니처 기타', desc: '리드기타 생산 ×3', cost: 400_000_000, effect: { kind: 'instrumentMult', target: 'lead', mult: 3 }, requires: { instrument: 'lead', owned: 25 } },
  { id: 'pad-1', name: '메트로놈 연습', desc: '패드를 누를 때 초당 생산의 1%를 더 얻음', cost: 500, effect: { kind: 'padShare', share: 0.01 } },
  { id: 'pad-2', name: '그루브 연습', desc: '패드를 누를 때 초당 생산의 2%를 더 얻음', cost: 50_000, effect: { kind: 'padShare', share: 0.02 } },
  { id: 'pad-3', name: '리듬 마스터', desc: '패드를 누를 때 초당 생산의 5%를 더 얻음', cost: 5_000_000, effect: { kind: 'padShare', share: 0.05 } },
  { id: 'synergy-x2', name: '합주 연습', desc: '악기끼리 주는 보너스 ×2', cost: 2_000_000, effect: { kind: 'synergyBoost', mult: 2 } },
  { id: 'beat-window', name: '귀 훈련', desc: '정박 판정 범위 ±80ms → ±110ms', cost: 10_000, effect: { kind: 'beatWindow', ms: 110 } },
];

export function upgradeDef(id: string): UpgradeDef | undefined {
  return UPGRADES.find((u) => u.id === id);
}
```

- [ ] **Step 5: `src/content/songs.ts`**

```ts
/**
 * 곡(프레스티지 1층) 관련 숫자.
 */

/** 첫 곡을 완성하려면 이번 곡에서 벌어야 하는 음표. Task 16에서 시뮬레이터로 조정한다 */
export const FIRST_SONG_GOAL = 1e9;

/** 정박 판정 창(±ms) 기본값 */
export const BASE_BEAT_WINDOW_MS = 80;

export const ROCK_BPM_MIN = 90;
export const ROCK_BPM_MAX = 120;

/** 곡 번호마다 정해지는 템포(같은 번호면 늘 같다) */
export function songBpm(index: number): number {
  return ROCK_BPM_MIN + ((index * 7) % (ROCK_BPM_MAX - ROCK_BPM_MIN + 1));
}
```

- [ ] **Step 6: 통과 확인**

Run: `npx vitest run src/content`
Expected: PASS (8 tests)

- [ ] **Step 7: Commit**

```bash
git add src/content
git commit -m "feat(content): 악기·업그레이드·곡 숫자 표"
```

---

### Task 4: 게임 상태

**Files:**
- Create: `src/core/state.ts`
- Test: `src/core/state.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, expect, it } from 'vitest';
import { D } from './num';
import { addNotes, initialState, isStateFinite } from './state';

describe('initialState', () => {
  it('음표 0, 악기 0, 첫 곡', () => {
    const s = initialState();
    expect(s.notes.eq(0)).toBe(true);
    expect(s.owned).toEqual({ drums: 0, bass: 0, rhythm: 0, keys: 0, lead: 0 });
    expect(s.upgrades).toEqual([]);
    expect(s.song).toEqual({ index: 0, bpm: 90 });
    expect(s.songsCompleted).toBe(0);
  });
});

describe('addNotes', () => {
  it('음표·이번 곡·전체 누적에 모두 더한다', () => {
    const s = addNotes(initialState(), D(5));
    expect(s.notes.eq(5)).toBe(true);
    expect(s.songEarned.eq(5)).toBe(true);
    expect(s.totalEarned.eq(5)).toBe(true);
  });
});

describe('isStateFinite', () => {
  it('초기 상태는 참', () => {
    expect(isStateFinite(initialState())).toBe(true);
  });
  it('음표가 NaN이면 거짓', () => {
    expect(isStateFinite({ ...initialState(), notes: D(NaN) })).toBe(false);
  });
  it('악기 수가 NaN이면 거짓', () => {
    const s = initialState();
    expect(isStateFinite({ ...s, owned: { ...s.owned, bass: NaN } })).toBe(false);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/core/state.test.ts`
Expected: FAIL — `Failed to resolve import "./state"`

- [ ] **Step 3: 구현 `src/core/state.ts`**

```ts
/**
 * 게임 상태 타입과 초기 상태. 상태는 바꾸지 않고 늘 새 객체를 만든다.
 */
import { INSTRUMENT_IDS, type InstrumentId } from '../content/instruments';
import { songBpm } from '../content/songs';
import { D, isFiniteD, type Decimal } from './num';

export type Owned = Record<InstrumentId, number>;

/** 패드 판정용 기억. 박자 기준점이 세션마다 바뀌므로 불러올 때 초기화한다 */
export interface PadState {
  combo: number;
  /** 마지막으로 센 클릭의 16분음표 칸 번호 */
  lastSlot: number;
  /** 마지막으로 정박을 인정한 박 번호 */
  lastOnBeat: number;
}

export interface SongState {
  index: number;
  bpm: number;
}

export interface GameState {
  notes: Decimal;
  /** 이번 곡에서 번 음표(곡 완성 조건) */
  songEarned: Decimal;
  /** 지금까지 번 음표(통계) */
  totalEarned: Decimal;
  owned: Owned;
  upgrades: readonly string[];
  compositionPoints: Decimal;
  /** 누적 완성 곡 수 */
  songsCompleted: number;
  song: SongState;
  pad: PadState;
  /** 게임 안에서 흐른 시간(초, 오프라인 포함) */
  playTimeSec: number;
}

const NEVER = Number.MIN_SAFE_INTEGER;

export function initialPad(): PadState {
  return { combo: 0, lastSlot: NEVER, lastOnBeat: NEVER };
}

export function emptyOwned(): Owned {
  return Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, 0])) as Owned;
}

export function initialState(): GameState {
  return {
    notes: D(0),
    songEarned: D(0),
    totalEarned: D(0),
    owned: emptyOwned(),
    upgrades: [],
    compositionPoints: D(0),
    songsCompleted: 0,
    song: { index: 0, bpm: songBpm(0) },
    pad: initialPad(),
    playTimeSec: 0,
  };
}

/** 번 음표를 음표·이번 곡·전체 누적에 더한다 */
export function addNotes(s: GameState, amount: Decimal): GameState {
  return {
    ...s,
    notes: s.notes.add(amount),
    songEarned: s.songEarned.add(amount),
    totalEarned: s.totalEarned.add(amount),
  };
}

/** NaN·무한대·음수가 없는지(저장 전, 불러온 뒤 검사) */
export function isStateFinite(s: GameState): boolean {
  const decs = [s.notes, s.songEarned, s.totalEarned, s.compositionPoints];
  if (!decs.every((d) => isFiniteD(d) && d.gte(0))) return false;
  if (!INSTRUMENT_IDS.every((id) => Number.isFinite(s.owned[id]) && s.owned[id] >= 0)) return false;
  return Number.isFinite(s.playTimeSec) && Number.isFinite(s.song.bpm) && s.song.bpm > 0;
}
```

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/core/state.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/core/state.ts src/core/state.test.ts
git commit -m "feat(core): 게임 상태와 초기 상태"
```

---

### Task 5: 업그레이드 효과와 생산

**Files:**
- Create: `src/core/effects.ts`, `src/core/production.ts`
- Test: `src/core/production.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, expect, it } from 'vitest';
import type { Owned } from './state';
import { initialState, type GameState } from './state';
import { effects } from './effects';
import { instrumentRate, totalRate } from './production';

function withOwned(owned: Partial<Owned>, upgrades: string[] = []): GameState {
  const s = initialState();
  return { ...s, owned: { ...s.owned, ...owned }, upgrades };
}

describe('effects', () => {
  it('업그레이드가 없으면 기본값', () => {
    const fx = effects(initialState());
    expect(fx.instrumentMult.drums).toBe(1);
    expect(fx.padShare).toBe(0);
    expect(fx.synergyBoost).toBe(1);
    expect(fx.beatWindowMs).toBe(80);
  });
  it('산 업그레이드를 합친다', () => {
    const fx = effects(withOwned({}, ['drums-x2', 'drums-x3', 'pad-1', 'pad-2', 'beat-window']));
    expect(fx.instrumentMult.drums).toBe(6);
    expect(fx.padShare).toBeCloseTo(0.03);
    expect(fx.beatWindowMs).toBe(110);
  });
});

describe('생산', () => {
  it('악기가 없으면 0', () => {
    expect(totalRate(initialState()).eq(0)).toBe(true);
  });
  it('드럼 1대 = 0.5/초', () => {
    expect(totalRate(withOwned({ drums: 1 })).toNumber()).toBeCloseTo(0.5);
  });
  it('시너지: 드럼 10 + 베이스 2', () => {
    const s = withOwned({ drums: 10, bass: 2 });
    expect(instrumentRate(s, 'drums').toNumber()).toBeCloseTo(5.3);
    expect(instrumentRate(s, 'bass').toNumber()).toBeCloseTo(8.8);
    expect(totalRate(s).toNumber()).toBeCloseTo(14.1);
  });
  it('보유 25대 마일스톤 ×2', () => {
    expect(instrumentRate(withOwned({ drums: 25 }), 'drums').toNumber()).toBeCloseTo(25);
  });
  it('악기 배율 업그레이드', () => {
    expect(instrumentRate(withOwned({ drums: 10 }, ['drums-x2']), 'drums').toNumber()).toBeCloseTo(10);
  });
  it('합주 연습은 시너지를 2배로', () => {
    const s = withOwned({ drums: 10, bass: 2 }, ['synergy-x2']);
    expect(instrumentRate(s, 'drums').toNumber()).toBeCloseTo(5.6);
  });
  it('리드기타는 밴드 전체 10대마다 +5%', () => {
    const s = withOwned({ drums: 19, lead: 1 });
    expect(instrumentRate(s, 'lead').toNumber()).toBeCloseTo(2750);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/core/production.test.ts`
Expected: FAIL — `Failed to resolve import "./effects"`

- [ ] **Step 3: `src/core/effects.ts`**

```ts
/**
 * 산 업그레이드의 효과를 하나로 합친다(생산·패드·판정이 함께 쓴다).
 */
import { INSTRUMENT_IDS, type InstrumentId } from '../content/instruments';
import { BASE_BEAT_WINDOW_MS } from '../content/songs';
import { upgradeDef } from '../content/upgrades';
import type { GameState } from './state';

export interface Effects {
  instrumentMult: Record<InstrumentId, number>;
  padShare: number;
  synergyBoost: number;
  beatWindowMs: number;
}

export function effects(s: GameState): Effects {
  const instrumentMult = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, 1])) as Record<InstrumentId, number>;
  let padShare = 0;
  let synergyBoost = 1;
  let beatWindowMs = BASE_BEAT_WINDOW_MS;
  for (const id of s.upgrades) {
    const e = upgradeDef(id)?.effect;
    if (!e) continue;
    switch (e.kind) {
      case 'instrumentMult':
        instrumentMult[e.target] *= e.mult;
        break;
      case 'padShare':
        padShare += e.share;
        break;
      case 'synergyBoost':
        synergyBoost *= e.mult;
        break;
      case 'beatWindow':
        beatWindowMs = Math.max(beatWindowMs, e.ms);
        break;
    }
  }
  return { instrumentMult, padShare, synergyBoost, beatWindowMs };
}
```

- [ ] **Step 4: `src/core/production.ts`**

```ts
/**
 * 악기별 배율(업그레이드·보유 마일스톤·시너지)과 초당 생산.
 */
import { INSTRUMENT_IDS, OWNED_MILESTONES, SYNERGIES, instrumentDef, type InstrumentId } from '../content/instruments';
import { effects, type Effects } from './effects';
import { D, type Decimal } from './num';
import type { GameState } from './state';

export function instrumentMultiplier(s: GameState, id: InstrumentId, fx: Effects = effects(s)): number {
  let m = fx.instrumentMult[id];
  m *= 2 ** OWNED_MILESTONES.filter((n) => s.owned[id] >= n).length;
  const total = INSTRUMENT_IDS.reduce((a, k) => a + s.owned[k], 0);
  for (const syn of SYNERGIES) {
    if (syn.target !== id) continue;
    const count = syn.source === 'all' ? total : s.owned[syn.source];
    m *= 1 + syn.bonus * Math.floor(count / syn.every) * fx.synergyBoost;
  }
  return m;
}

export function instrumentRate(s: GameState, id: InstrumentId, fx: Effects = effects(s)): Decimal {
  return D(instrumentDef(id).baseRate).mul(s.owned[id]).mul(instrumentMultiplier(s, id, fx));
}

/** 밴드 전체 초당 음표 */
export function totalRate(s: GameState): Decimal {
  const fx = effects(s);
  return INSTRUMENT_IDS.reduce((a, id) => a.add(instrumentRate(s, id, fx)), D(0));
}
```

- [ ] **Step 5: 통과 확인**

Run: `npx vitest run src/core/production.test.ts`
Expected: PASS (9 tests)

- [ ] **Step 6: Commit**

```bash
git add src/core/effects.ts src/core/production.ts src/core/production.test.ts
git commit -m "feat(core): 업그레이드 효과와 악기 생산·시너지"
```

---

### Task 6: 구매

**Files:**
- Create: `src/core/buy.ts`
- Test: `src/core/buy.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, expect, it } from 'vitest';
import { upgradeDef } from '../content/upgrades';
import { buyInstrument, buyUpgrade, instrumentCost, isInstrumentVisible, isUpgradeAvailable } from './buy';
import { D } from './num';
import { initialState, type GameState } from './state';

function rich(patch: Partial<GameState> = {}): GameState {
  return { ...initialState(), notes: D(1e12), ...patch };
}

describe('악기 가격', () => {
  it('15 → 18 → 20 (올림)', () => {
    const s = initialState();
    expect(instrumentCost(s, 'drums').toNumber()).toBe(15);
    expect(instrumentCost({ ...s, owned: { ...s.owned, drums: 1 } }, 'drums').toNumber()).toBe(18);
    expect(instrumentCost({ ...s, owned: { ...s.owned, drums: 2 } }, 'drums').toNumber()).toBe(20);
  });
});

describe('악기 보이기', () => {
  it('드럼은 늘 보인다', () => {
    expect(isInstrumentVisible(initialState(), 'drums')).toBe(true);
  });
  it('베이스는 이번 곡에서 100 ♪(가격의 절반)를 벌면 보인다', () => {
    expect(isInstrumentVisible(initialState(), 'bass')).toBe(false);
    expect(isInstrumentVisible({ ...initialState(), songEarned: D(100) }, 'bass')).toBe(true);
  });
  it('가지고 있으면 보인다', () => {
    const s = initialState();
    expect(isInstrumentVisible({ ...s, owned: { ...s.owned, bass: 1 } }, 'bass')).toBe(true);
  });
});

describe('buyInstrument', () => {
  it('돈이 있으면 산다', () => {
    const s = buyInstrument({ ...initialState(), notes: D(20) }, 'drums');
    expect(s.owned.drums).toBe(1);
    expect(s.notes.toNumber()).toBe(5);
  });
  it('돈이 모자라면 그대로', () => {
    const s0 = { ...initialState(), notes: D(10) };
    expect(buyInstrument(s0, 'drums')).toBe(s0);
  });
  it('안 보이는 악기는 못 산다', () => {
    const s0 = rich();
    expect(buyInstrument(s0, 'lead')).toBe(s0);
  });
});

describe('업그레이드', () => {
  it('드럼 10대가 있어야 새 드럼 스틱이 열린다', () => {
    const u = upgradeDef('drums-x2')!;
    const s = rich();
    expect(isUpgradeAvailable({ ...s, owned: { ...s.owned, drums: 9 } }, u)).toBe(false);
    expect(isUpgradeAvailable({ ...s, owned: { ...s.owned, drums: 10 } }, u)).toBe(true);
  });
  it('사면 목록에 들어가고 다시는 못 산다', () => {
    const s0 = rich();
    const s1 = buyUpgrade(s0, 'pad-1');
    expect(s1.upgrades).toEqual(['pad-1']);
    expect(s1.notes.toNumber()).toBe(1e12 - 500);
    expect(buyUpgrade(s1, 'pad-1')).toBe(s1);
  });
  it('없는 id는 그대로', () => {
    const s0 = rich();
    expect(buyUpgrade(s0, '없음')).toBe(s0);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/core/buy.test.ts`
Expected: FAIL — `Failed to resolve import "./buy"`

- [ ] **Step 3: 구현 `src/core/buy.ts`**

```ts
/**
 * 가격·보이기 규칙·구매. 살 수 없으면 같은 상태 객체를 그대로 돌려준다.
 */
import { instrumentDef, type InstrumentId } from '../content/instruments';
import { upgradeDef, type UpgradeDef } from '../content/upgrades';
import { D, type Decimal } from './num';
import type { GameState } from './state';

export function instrumentCost(s: GameState, id: InstrumentId): Decimal {
  const d = instrumentDef(id);
  return D(d.baseCost).mul(D(d.costGrowth).pow(s.owned[id])).ceil();
}

/** 드럼은 처음부터, 나머지는 이번 곡에서 기본 가격의 절반을 벌었거나 이미 가지고 있으면 보인다 */
export function isInstrumentVisible(s: GameState, id: InstrumentId): boolean {
  if (id === 'drums' || s.owned[id] > 0) return true;
  return s.songEarned.gte(instrumentDef(id).baseCost / 2);
}

export function buyInstrument(s: GameState, id: InstrumentId): GameState {
  if (!isInstrumentVisible(s, id)) return s;
  const cost = instrumentCost(s, id);
  if (s.notes.lt(cost)) return s;
  return { ...s, notes: s.notes.sub(cost), owned: { ...s.owned, [id]: s.owned[id] + 1 } };
}

export function isUpgradeAvailable(s: GameState, u: UpgradeDef): boolean {
  if (s.upgrades.includes(u.id)) return false;
  return !u.requires || s.owned[u.requires.instrument] >= u.requires.owned;
}

export function buyUpgrade(s: GameState, id: string): GameState {
  const u = upgradeDef(id);
  if (!u || !isUpgradeAvailable(s, u) || s.notes.lt(u.cost)) return s;
  return { ...s, notes: s.notes.sub(u.cost), upgrades: [...s.upgrades, id] };
}
```

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/core/buy.test.ts`
Expected: PASS (10 tests)

- [ ] **Step 5: Commit**

```bash
git add src/core/buy.ts src/core/buy.test.ts
git commit -m "feat(core): 악기·업그레이드 구매"
```

---

### Task 7: 박자 판정과 패드

판정 규칙(설계서 1.2):
- 가장 가까운 박과의 차이가 판정 창(기본 ±80ms) 안이면 정박. 배율 = min(5, 2 + 0.2 × (콤보 − 1))
- 정박 밖 클릭은 ×1, 콤보 0
- 같은 박에 두 번째로 창 안에 들어온 클릭은 ×1, 콤보는 그대로
- 직전 정박에서 4박(1마디)보다 멀면 콤보를 1부터 다시
- 16분음표 칸 하나에 클릭 하나만 센다(한 박 최대 4번)
- 얻는 양 = (1 + 초당 생산 × padShare) × 배율

**Files:**
- Create: `src/core/beat.ts`, `src/core/tap.ts`
- Test: `src/core/beat.test.ts`, `src/core/tap.test.ts`

- [ ] **Step 1: 실패하는 테스트 `src/core/beat.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { beatInBar, beatMs, nearestBeat, slotIndex } from './beat';

describe('박자 격자 (120 BPM, 기준점 0)', () => {
  it('한 박 = 500ms', () => {
    expect(beatMs(120)).toBe(500);
  });
  it('가장 가까운 박과 차이', () => {
    const a = nearestBeat(1010, 0, 120);
    expect(a.beat).toBe(2);
    expect(a.offsetMs).toBeCloseTo(10);
    const b = nearestBeat(1260, 0, 120);
    expect(b.beat).toBe(3);
    expect(b.offsetMs).toBeCloseTo(-240);
  });
  it('16분음표 칸 번호', () => {
    expect(slotIndex(1010, 0, 120)).toBe(8);
    expect(slotIndex(-60, 0, 120)).toBe(-1);
  });
  it('마디 안 박 위치 0~3', () => {
    expect(beatInBar(0, 0, 120)).toBe(0);
    expect(beatInBar(1600, 0, 120)).toBe(3);
    expect(beatInBar(2100, 0, 120)).toBe(0);
    expect(beatInBar(-100, 0, 120)).toBe(3);
  });
});
```

- [ ] **Step 2: 실패하는 테스트 `src/core/tap.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { D } from './num';
import { initialState, type GameState } from './state';
import { tap, tapMultiplier } from './tap';

/** 120 BPM(한 박 500ms), 기준점 0 */
function s120(patch: Partial<GameState> = {}): GameState {
  return { ...initialState(), song: { index: 0, bpm: 120 }, ...patch };
}

function tapAll(s: GameState, times: number[]) {
  let st = s;
  let last = tap(st, times[0], 0);
  st = last.state;
  for (const t of times.slice(1)) {
    last = tap(st, t, 0);
    st = last.state;
  }
  return last;
}

describe('tapMultiplier', () => {
  it('콤보 1 = ×2, 2 = ×2.2, 16 이상 = ×5', () => {
    expect(tapMultiplier(1)).toBe(2);
    expect(tapMultiplier(2)).toBeCloseTo(2.2);
    expect(tapMultiplier(16)).toBe(5);
    expect(tapMultiplier(40)).toBe(5);
  });
});

describe('tap', () => {
  it('정박이면 ×2로 2 ♪', () => {
    const r = tap(s120(), 0, 0);
    expect(r.result).toMatchObject({ counted: true, onBeat: true, mult: 2, combo: 1 });
    expect(r.state.notes.toNumber()).toBe(2);
    expect(r.state.songEarned.toNumber()).toBe(2);
  });
  it('연속 정박이면 콤보가 쌓인다', () => {
    const r = tapAll(s120(), [0, 500, 1000]);
    expect(r.result.combo).toBe(3);
    expect(r.result.mult).toBeCloseTo(2.4);
  });
  it('박자 밖이면 ×1, 콤보 0', () => {
    const r = tapAll(s120(), [0, 500, 1250]);
    expect(r.result).toMatchObject({ onBeat: false, mult: 1, combo: 0 });
  });
  it('같은 16분 칸 두 번째 클릭은 세지 않는다', () => {
    const first = tap(s120(), 0, 0);
    const second = tap(first.state, 10, 0);
    expect(second.result.counted).toBe(false);
    expect(second.state).toBe(first.state);
  });
  it('같은 박에 두 번째로 창 안에 든 클릭은 ×1, 콤보 그대로', () => {
    const r = tapAll(s120(), [-60, 60]);
    expect(r.result).toMatchObject({ counted: true, onBeat: false, mult: 1, combo: 1 });
  });
  it('1마디보다 오래 쉬면 콤보를 1부터', () => {
    const r = tapAll(s120(), [0, 500, 3500]);
    expect(r.result.combo).toBe(1);
  });
  it('콤보 16번이면 ×5', () => {
    const r = tapAll(s120(), Array.from({ length: 16 }, (_, i) => i * 500));
    expect(r.result.mult).toBe(5);
  });
  it('귀 훈련을 사면 ±110ms까지 정박', () => {
    expect(tap(s120(), 100, 0).result.onBeat).toBe(false);
    expect(tap(s120({ upgrades: ['beat-window'] }), 100, 0).result.onBeat).toBe(true);
  });
  it('패드 업그레이드: 초당 생산의 1%를 더한다', () => {
    const base = s120({ upgrades: ['pad-1'], notes: D(0) });
    const st = { ...base, owned: { ...base.owned, drums: 10 } }; // 초당 5
    expect(tap(st, 0, 0).result.gain.toNumber()).toBeCloseTo(2.1);
  });
});
```

- [ ] **Step 3: 실패 확인**

Run: `npx vitest run src/core/beat.test.ts src/core/tap.test.ts`
Expected: FAIL — `Failed to resolve import "./beat"`

- [ ] **Step 4: `src/core/beat.ts`**

```ts
/**
 * 박자 격자 계산. 시각은 ms, originMs = 1박째(박 번호 0)의 시각.
 * 계획 2에서 오디오 시계를 같은 기준으로 맞춘다.
 */

export function beatMs(bpm: number): number {
  return 60000 / bpm;
}

/** 가장 가까운 박 번호와 그 박에서 얼마나 벗어났는지(ms, 음수 = 이름) */
export function nearestBeat(tMs: number, originMs: number, bpm: number): { beat: number; offsetMs: number } {
  const b = beatMs(bpm);
  const pos = (tMs - originMs) / b;
  const beat = Math.round(pos);
  return { beat, offsetMs: (pos - beat) * b };
}

/** 16분음표 칸 번호(한 박 = 4칸) */
export function slotIndex(tMs: number, originMs: number, bpm: number): number {
  return Math.floor((tMs - originMs) / (beatMs(bpm) / 4));
}

/** 지금 마디 안에서 몇 번째 박인지(0~3, 4/4박자) */
export function beatInBar(tMs: number, originMs: number, bpm: number): number {
  const i = Math.floor((tMs - originMs) / beatMs(bpm));
  return ((i % 4) + 4) % 4;
}
```

- [ ] **Step 5: `src/core/tap.ts`**

```ts
/**
 * 박자 패드 한 번 누르기: 판정·콤보·획득. 규칙은 설계서 1.2.
 */
import { nearestBeat, slotIndex } from './beat';
import { effects, type Effects } from './effects';
import { D, type Decimal } from './num';
import { totalRate } from './production';
import { addNotes, type GameState } from './state';

export interface TapResult {
  /** 16분 칸 중복이라 무시했으면 false */
  counted: boolean;
  onBeat: boolean;
  mult: number;
  gain: Decimal;
  combo: number;
}

export const MAX_TAP_MULT = 5;
/** 직전 정박에서 이 박 수보다 멀면 콤보를 1부터 다시 */
export const COMBO_GAP_BEATS = 4;

export function tapMultiplier(combo: number): number {
  return Math.min(MAX_TAP_MULT, 2 + 0.2 * (combo - 1));
}

/** 배율 곱하기 전 한 번 누를 때 얻는 양 */
export function tapBaseGain(s: GameState, fx: Effects = effects(s)): Decimal {
  return D(1).add(totalRate(s).mul(fx.padShare));
}

export function tap(s: GameState, tMs: number, originMs: number): { state: GameState; result: TapResult } {
  const bpm = s.song.bpm;
  const slot = slotIndex(tMs, originMs, bpm);
  if (slot === s.pad.lastSlot) {
    return { state: s, result: { counted: false, onBeat: false, mult: 0, gain: D(0), combo: s.pad.combo } };
  }
  const fx = effects(s);
  const { beat, offsetMs } = nearestBeat(tMs, originMs, bpm);
  const inWindow = Math.abs(offsetMs) <= fx.beatWindowMs;
  let { combo, lastOnBeat } = s.pad;
  let mult = 1;
  let onBeat = false;
  if (inWindow && beat !== lastOnBeat) {
    combo = beat - lastOnBeat <= COMBO_GAP_BEATS ? combo + 1 : 1;
    lastOnBeat = beat;
    mult = tapMultiplier(combo);
    onBeat = true;
  } else if (!inWindow) {
    combo = 0;
  }
  const gain = tapBaseGain(s, fx).mul(mult);
  const state = addNotes({ ...s, pad: { combo, lastSlot: slot, lastOnBeat } }, gain);
  return { state, result: { counted: true, onBeat, mult, gain, combo } };
}
```

- [ ] **Step 6: 통과 확인**

Run: `npx vitest run src/core/beat.test.ts src/core/tap.test.ts`
Expected: PASS (14 tests)

- [ ] **Step 7: Commit**

```bash
git add src/core/beat.ts src/core/tap.ts src/core/beat.test.ts src/core/tap.test.ts
git commit -m "feat(core): 박자 패드 판정·콤보"
```

---

### Task 8: 시간 흐름 (tick)

**Files:**
- Create: `src/core/tick.ts`
- Test: `src/core/tick.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, expect, it } from 'vitest';
import { initialState, type GameState } from './state';
import { tick } from './tick';

function drums(n: number): GameState {
  const s = initialState();
  return { ...s, owned: { ...s.owned, drums: n } };
}

describe('tick', () => {
  it('드럼 10대(5/초)로 2초 → 10 ♪', () => {
    const s = tick(drums(10), 2);
    expect(s.notes.toNumber()).toBeCloseTo(10);
    expect(s.songEarned.toNumber()).toBeCloseTo(10);
    expect(s.playTimeSec).toBe(2);
  });
  it.each([0, -5, NaN, Infinity])('경과 %s초는 무시', (dt) => {
    const s0 = drums(10);
    expect(tick(s0, dt)).toBe(s0);
  });
  it('결과가 깨지면 이전 상태 유지', () => {
    const s0 = drums(NaN);
    expect(tick(s0, 1)).toBe(s0);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/core/tick.test.ts`
Expected: FAIL — `Failed to resolve import "./tick"`

- [ ] **Step 3: 구현 `src/core/tick.ts`**

```ts
/**
 * 시간 흐름: dtSec초 동안 악기가 만든 음표를 더한다.
 * 경과가 0 이하·NaN·무한대이면(PC 시계 되돌림 등) 무시하고, 결과가 깨지면 이전 상태를 돌려준다.
 */
import { totalRate } from './production';
import { addNotes, isStateFinite, type GameState } from './state';

export function tick(s: GameState, dtSec: number): GameState {
  if (!Number.isFinite(dtSec) || dtSec <= 0) return s;
  const next = addNotes({ ...s, playTimeSec: s.playTimeSec + dtSec }, totalRate(s).mul(dtSec));
  return isStateFinite(next) ? next : s;
}
```

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/core/tick.test.ts`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add src/core/tick.ts src/core/tick.test.ts
git commit -m "feat(core): 시간 흐름 tick"
```

---

### Task 9: 곡 완성 (프레스티지 1층)

**Files:**
- Create: `src/core/song.ts`
- Test: `src/core/song.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, expect, it } from 'vitest';
import { FIRST_SONG_GOAL, songBpm } from '../content/songs';
import { D } from './num';
import { canCompleteSong, completeSong, songGoal, songPoints } from './song';
import { initialState, type GameState } from './state';

function earned(mult: number): GameState {
  const s = initialState();
  return {
    ...s,
    notes: D(123),
    songEarned: D(FIRST_SONG_GOAL).mul(mult),
    totalEarned: D(FIRST_SONG_GOAL).mul(mult),
    owned: { ...s.owned, drums: 30, bass: 5 },
    upgrades: ['pad-1'],
    playTimeSec: 99,
  };
}

describe('곡 목표와 포인트', () => {
  it('첫 곡 목표 = FIRST_SONG_GOAL', () => {
    expect(songGoal().eq(FIRST_SONG_GOAL)).toBe(true);
  });
  it('목표에 못 미치면 완성 못 함', () => {
    expect(canCompleteSong(earned(0.99))).toBe(false);
    expect(canCompleteSong(earned(1))).toBe(true);
  });
  it('포인트 = floor(√(번 양 / 목표)), 최소 1', () => {
    expect(songPoints(earned(1)).toNumber()).toBe(1);
    expect(songPoints(earned(4)).toNumber()).toBe(2);
    expect(songPoints(earned(10)).toNumber()).toBe(3);
  });
});

describe('completeSong', () => {
  it('음표·악기·업그레이드를 초기화하고 포인트·곡 수를 올린다', () => {
    const s = completeSong(earned(4));
    expect(s.notes.eq(0)).toBe(true);
    expect(s.songEarned.eq(0)).toBe(true);
    expect(s.owned).toEqual({ drums: 0, bass: 0, rhythm: 0, keys: 0, lead: 0 });
    expect(s.upgrades).toEqual([]);
    expect(s.compositionPoints.toNumber()).toBe(2);
    expect(s.songsCompleted).toBe(1);
    expect(s.song).toEqual({ index: 1, bpm: songBpm(1) });
  });
  it('통계는 남는다', () => {
    const s = completeSong(earned(1));
    expect(s.totalEarned.eq(FIRST_SONG_GOAL)).toBe(true);
    expect(s.playTimeSec).toBe(99);
  });
  it('조건이 안 되면 그대로', () => {
    const s0 = earned(0.5);
    expect(completeSong(s0)).toBe(s0);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/core/song.test.ts`
Expected: FAIL — `Failed to resolve import "./song"`

- [ ] **Step 3: 구현 `src/core/song.ts`**

```ts
/**
 * 곡 완성(프레스티지 1층): 목표, 작곡 포인트, 초기화.
 * 계획 3에서 장르 배율·작곡 트리가 붙는다.
 */
import { FIRST_SONG_GOAL, songBpm } from '../content/songs';
import { D, Decimal } from './num';
import { emptyOwned, initialPad, type GameState } from './state';

export function songGoal(): Decimal {
  return D(FIRST_SONG_GOAL);
}

export function canCompleteSong(s: GameState): boolean {
  return s.songEarned.gte(songGoal());
}

/** floor(√(이번 곡 번 음표 / 목표)), 최소 1 */
export function songPoints(s: GameState): Decimal {
  return Decimal.max(1, s.songEarned.div(songGoal()).sqrt().floor());
}

export function completeSong(s: GameState): GameState {
  if (!canCompleteSong(s)) return s;
  const index = s.song.index + 1;
  return {
    ...s,
    notes: D(0),
    songEarned: D(0),
    owned: emptyOwned(),
    upgrades: [],
    pad: initialPad(),
    compositionPoints: s.compositionPoints.add(songPoints(s)),
    songsCompleted: s.songsCompleted + 1,
    song: { index, bpm: songBpm(index) },
  };
}
```

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/core/song.test.ts`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add src/core/song.ts src/core/song.test.ts
git commit -m "feat(core): 곡 완성과 작곡 포인트"
```

---

### Task 10: 저장 직렬화

**Files:**
- Create: `src/save/serialize.ts`
- Test: `src/save/serialize.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, expect, it } from 'vitest';
import { D } from '../core/num';
import { initialState, type GameState } from '../core/state';
import { SAVE_VERSION, SaveError, fromJSON, toJSON } from './serialize';

function sample(): GameState {
  const s = initialState();
  return {
    ...s,
    notes: D('1.5e45'),
    songEarned: D(1234.5),
    totalEarned: D('2e50'),
    owned: { ...s.owned, drums: 12, bass: 3 },
    upgrades: ['pad-1', 'drums-x2'],
    compositionPoints: D(7),
    songsCompleted: 2,
    song: { index: 2, bpm: 104 },
    pad: { combo: 5, lastSlot: 40, lastOnBeat: 10 },
    playTimeSec: 3600,
  };
}

describe('toJSON / fromJSON', () => {
  it('왕복하면 같은 내용(패드 기억은 초기화)', () => {
    const text = toJSON(sample(), 1000);
    const { state, savedAt } = fromJSON(text);
    expect(savedAt).toBe(1000);
    expect(toJSON(state, 1000)).toBe(text);
    expect(state.pad).toEqual(initialState().pad);
    expect(state.notes.toString()).toBe(D('1.5e45').toString());
  });
  it('빠진 칸은 기본값으로 채운다', () => {
    const text = JSON.stringify({ version: SAVE_VERSION, savedAt: 5, state: { notes: '10' } });
    const { state } = fromJSON(text);
    expect(state.notes.toNumber()).toBe(10);
    expect(state.upgrades).toEqual([]);
    expect(state.owned.drums).toBe(0);
  });
  it('JSON이 아니면 SaveError', () => {
    expect(() => fromJSON('{깨짐')).toThrow(SaveError);
  });
  it('더 새 버전이면 SaveError', () => {
    const text = JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 0, state: {} });
    expect(() => fromJSON(text)).toThrow(SaveError);
  });
  it('숫자가 NaN이면 SaveError', () => {
    const text = JSON.stringify({ version: SAVE_VERSION, savedAt: 0, state: { notes: 'NaN' } });
    expect(() => fromJSON(text)).toThrow(SaveError);
  });
  it('숫자 문자열이 엉망이면 SaveError', () => {
    const text = JSON.stringify({ version: SAVE_VERSION, savedAt: 0, state: { notes: 'abc' } });
    expect(() => fromJSON(text)).toThrow(SaveError);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/save/serialize.test.ts`
Expected: FAIL — `Failed to resolve import "./serialize"`

- [ ] **Step 3: 구현 `src/save/serialize.ts`**

```ts
/**
 * 세이브 JSON ↔ GameState. 형식: { version, savedAt, state }. 큰 숫자는 문자열.
 * 버전을 올릴 때는 MIGRATIONS[예전 버전]에 변환 함수를 더한다.
 * 패드 기억은 저장하지 않는다(박자 기준점이 세션마다 바뀜).
 */
import { INSTRUMENT_IDS } from '../content/instruments';
import { D, type Decimal } from '../core/num';
import { initialPad, initialState, isStateFinite, type GameState, type Owned } from '../core/state';

export const SAVE_VERSION = 1;

export class SaveError extends Error {}

type Raw = Record<string, unknown>;

/** MIGRATIONS[v]: 버전 v 세이브의 state → 버전 v+1 */
const MIGRATIONS: Record<number, (s: Raw) => Raw> = {};

export function toJSON(s: GameState, savedAt: number): string {
  const state = {
    notes: s.notes.toString(),
    songEarned: s.songEarned.toString(),
    totalEarned: s.totalEarned.toString(),
    owned: s.owned,
    upgrades: s.upgrades,
    compositionPoints: s.compositionPoints.toString(),
    songsCompleted: s.songsCompleted,
    song: s.song,
    playTimeSec: s.playTimeSec,
  };
  return JSON.stringify({ version: SAVE_VERSION, savedAt, state });
}

function asRaw(v: unknown): Raw {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {};
}

function dec(v: unknown, fallback: Decimal): Decimal {
  if (v === undefined) return fallback;
  if (typeof v !== 'string' && typeof v !== 'number') throw new SaveError('세이브 숫자를 읽을 수 없습니다');
  try {
    return D(v);
  } catch {
    throw new SaveError('세이브 숫자를 읽을 수 없습니다');
  }
}

function num(v: unknown, fallback: number): number {
  if (v === undefined) return fallback;
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new SaveError('세이브 숫자가 깨져 있습니다');
  return v;
}

export function fromJSON(text: string): { state: GameState; savedAt: number } {
  let raw: Raw;
  try {
    raw = asRaw(JSON.parse(text));
  } catch {
    throw new SaveError('세이브를 읽을 수 없습니다');
  }
  const version = raw.version;
  if (typeof version !== 'number') throw new SaveError('세이브 형식이 아닙니다');
  if (version > SAVE_VERSION) throw new SaveError('더 새 버전 게임의 세이브입니다. 게임을 새로 고침해 주세요');
  let s = asRaw(raw.state);
  for (let v = version; v < SAVE_VERSION; v++) {
    const migrate = MIGRATIONS[v];
    if (!migrate) throw new SaveError(`버전 ${v} 세이브는 바꿀 수 없습니다`);
    s = migrate(s);
  }
  const base = initialState();
  const ownedRaw = asRaw(s.owned);
  const owned = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, num(ownedRaw[id], 0)])) as Owned;
  const songRaw = asRaw(s.song);
  const state: GameState = {
    notes: dec(s.notes, base.notes),
    songEarned: dec(s.songEarned, base.songEarned),
    totalEarned: dec(s.totalEarned, base.totalEarned),
    owned,
    upgrades: Array.isArray(s.upgrades) ? s.upgrades.filter((u): u is string => typeof u === 'string') : [],
    compositionPoints: dec(s.compositionPoints, base.compositionPoints),
    songsCompleted: num(s.songsCompleted, 0),
    song: { index: num(songRaw.index, base.song.index), bpm: num(songRaw.bpm, base.song.bpm) },
    pad: initialPad(),
    playTimeSec: num(s.playTimeSec, 0),
  };
  if (!isStateFinite(state)) throw new SaveError('세이브 숫자가 깨져 있습니다');
  return { state, savedAt: typeof raw.savedAt === 'number' ? raw.savedAt : Date.now() };
}
```

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/save/serialize.test.ts`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add src/save/serialize.ts src/save/serialize.test.ts
git commit -m "feat(save): 세이브 직렬화와 버전 검사"
```

---

### Task 11: 저장소와 백업

**Files:**
- Create: `src/save/storage.ts`
- Test: `src/save/storage.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, expect, it } from 'vitest';
import { D } from '../core/num';
import { initialState } from '../core/state';
import { memoryStorage } from '../test/memoryStorage';
import { BACKUP_KEY, SAVE_KEY, loadGame, saveGame } from './storage';

describe('saveGame / loadGame', () => {
  it('저장이 없으면 새 게임', () => {
    const r = loadGame(memoryStorage());
    expect(r.source).toBe('new');
    expect(r.savedAt).toBeNull();
  });
  it('저장한 것을 불러온다', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), notes: D(42) }, 1000);
    const r = loadGame(st);
    expect(r.source).toBe('main');
    expect(r.state.notes.toNumber()).toBe(42);
    expect(r.savedAt).toBe(1000);
  });
  it('두 번째 저장 때 첫 저장이 백업으로 간다', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), notes: D(1) }, 1000);
    const first = st.getItem(SAVE_KEY);
    saveGame(st, { ...initialState(), notes: D(2) }, 2000);
    expect(st.getItem(BACKUP_KEY)).toBe(first);
  });
  it('현재 저장이 깨졌으면 백업을 불러온다', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), notes: D(1) }, 1000);
    saveGame(st, { ...initialState(), notes: D(2) }, 2000);
    st.setItem(SAVE_KEY, '{깨짐');
    const r = loadGame(st);
    expect(r.source).toBe('backup');
    expect(r.state.notes.toNumber()).toBe(1);
  });
  it('깨진 현재 저장은 백업을 덮어쓰지 않는다', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), notes: D(1) }, 1000);
    saveGame(st, { ...initialState(), notes: D(2) }, 2000);
    const backup = st.getItem(BACKUP_KEY);
    st.setItem(SAVE_KEY, '{깨짐');
    saveGame(st, { ...initialState(), notes: D(3) }, 3000);
    expect(st.getItem(BACKUP_KEY)).toBe(backup);
  });
  it('깨진 상태(NaN)는 저장하지 않는다', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), notes: D(NaN) }, 1000);
    expect(st.getItem(SAVE_KEY)).toBeNull();
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/save/storage.test.ts`
Expected: FAIL — `Failed to resolve import "./storage"`

- [ ] **Step 3: 구현 `src/save/storage.ts`**

```ts
/**
 * 브라우저 저장소(localStorage)에 저장·불러오기. 저장할 때마다 직전 저장을 백업 칸에 옮겨 두고,
 * 현재 저장이 깨졌으면 백업을 불러온다. 깨진 상태는 저장하지 않는다.
 */
import { initialState, isStateFinite, type GameState } from '../core/state';
import { fromJSON, toJSON } from './serialize';

export const SAVE_KEY = 'band-master-save';
export const BACKUP_KEY = 'band-master-save-backup';

export type LoadSource = 'main' | 'backup' | 'new';

export interface Loaded {
  state: GameState;
  savedAt: number | null;
  source: LoadSource;
}

function isReadable(text: string): boolean {
  try {
    fromJSON(text);
    return true;
  } catch {
    return false;
  }
}

export function saveGame(storage: Storage, s: GameState, now: number): void {
  if (!isStateFinite(s)) return;
  const prev = storage.getItem(SAVE_KEY);
  if (prev !== null && isReadable(prev)) storage.setItem(BACKUP_KEY, prev);
  storage.setItem(SAVE_KEY, toJSON(s, now));
}

export function loadGame(storage: Storage): Loaded {
  const candidates = [
    [SAVE_KEY, 'main'],
    [BACKUP_KEY, 'backup'],
  ] as const;
  for (const [key, source] of candidates) {
    const text = storage.getItem(key);
    if (text === null) continue;
    try {
      return { ...fromJSON(text), source };
    } catch {
      // 다음 후보로
    }
  }
  return { state: initialState(), savedAt: null, source: 'new' };
}
```

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/save/storage.test.ts`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add src/save/storage.ts src/save/storage.test.ts
git commit -m "feat(save): 저장소 저장·백업·불러오기"
```

---

### Task 12: 세이브 코드 (두 PC 사이 옮기기)

형식: `BM1.<JSON의 UTF-8 base64>.<FNV-1a 체크섬 8자리>`

**Files:**
- Create: `src/save/code.ts`
- Test: `src/save/code.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { D } from '../core/num';
import { initialState } from '../core/state';
import { exportCode, importCode } from './code';
import { SaveError } from './serialize';

describe('세이브 코드', () => {
  it('내보낸 코드를 가져오면 같은 상태', () => {
    const code = exportCode({ ...initialState(), notes: D('3.3e33'), upgrades: ['pad-1'] }, 777);
    expect(code.startsWith('BM1.')).toBe(true);
    const r = importCode(code);
    expect(r.state.notes.toString()).toBe(D('3.3e33').toString());
    expect(r.state.upgrades).toEqual(['pad-1']);
    expect(r.savedAt).toBe(777);
  });
  it('앞뒤 공백은 무시', () => {
    const code = exportCode(initialState(), 1);
    expect(() => importCode(`  ${code}\n`)).not.toThrow();
  });
  it('다른 문자열은 SaveError', () => {
    expect(() => importCode('hello')).toThrow(SaveError);
  });
  it('중간이 바뀌면 SaveError', () => {
    const code = exportCode(initialState(), 1);
    const [p, body, sum] = code.split('.');
    const broken = `${p}.${body.slice(0, -4)}AAAA.${sum}`;
    expect(() => importCode(broken)).toThrow(SaveError);
  });
});
```

(`// @vitest-environment node`: jsdom 환경에서는 TextDecoder가 jsdom의 Uint8Array를 거부할 수 있어 이 파일만 node 환경으로 돌린다.)

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/save/code.test.ts`
Expected: FAIL — `Failed to resolve import "./code"`

- [ ] **Step 3: 구현 `src/save/code.ts`**

```ts
/**
 * 세이브 코드: 회사·집 PC 사이에 진행을 복사·붙여넣기로 옮긴다.
 * 형식 BM1.<JSON의 UTF-8 base64>.<FNV-1a 8자리>. 체크섬이 안 맞으면 덮어쓰지 않는다.
 */
import type { GameState } from '../core/state';
import { SaveError, fromJSON, toJSON } from './serialize';

const PREFIX = 'BM1';

function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function toBase64(text: string): string {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64(b64: string): string {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function exportCode(s: GameState, now: number): string {
  const json = toJSON(s, now);
  return `${PREFIX}.${toBase64(json)}.${fnv1a(json)}`;
}

export function importCode(code: string): { state: GameState; savedAt: number } {
  const parts = code.trim().split('.');
  if (parts.length !== 3 || parts[0] !== PREFIX) throw new SaveError('Band Master 세이브 코드가 아닙니다');
  let json: string;
  try {
    json = fromBase64(parts[1]);
  } catch {
    throw new SaveError('세이브 코드가 깨져 있습니다');
  }
  if (fnv1a(json) !== parts[2]) throw new SaveError('세이브 코드가 중간에 잘렸거나 바뀌었습니다');
  return fromJSON(json);
}
```

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/save/code.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/save/code.ts src/save/code.test.ts
git commit -m "feat(save): 세이브 코드 내보내기·가져오기"
```

---

### Task 13: 오프라인 진행

**Files:**
- Create: `src/save/offline.ts`
- Test: `src/save/offline.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, expect, it } from 'vitest';
import { initialState, type GameState } from '../core/state';
import { BASE_OFFLINE_CAP_SEC, applyOffline } from './offline';

function drums10(): GameState {
  const s = initialState();
  return { ...s, owned: { ...s.owned, drums: 10 } }; // 초당 5
}

describe('applyOffline', () => {
  it('100초 비우면 500 ♪', () => {
    const r = applyOffline(drums10(), 100);
    expect(r.appliedSec).toBe(100);
    expect(r.gained.toNumber()).toBeCloseTo(500);
    expect(r.state.notes.toNumber()).toBeCloseTo(500);
  });
  it('한도(1시간)까지만', () => {
    const r = applyOffline(drums10(), 10 * 3600);
    expect(BASE_OFFLINE_CAP_SEC).toBe(3600);
    expect(r.appliedSec).toBe(3600);
    expect(r.gained.toNumber()).toBeCloseTo(18000);
  });
  it.each([0, -100, NaN])('경과 %s초는 아무것도 안 함', (sec) => {
    const s0 = drums10();
    const r = applyOffline(s0, sec);
    expect(r.state).toBe(s0);
    expect(r.appliedSec).toBe(0);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/save/offline.test.ts`
Expected: FAIL — `Failed to resolve import "./offline"`

- [ ] **Step 3: 구현 `src/save/offline.ts`**

```ts
/**
 * 오프라인 진행: 다시 열었을 때 비운 시간(한도까지)만큼 진행시킨다.
 * 계획 3에서 매니저가 오프라인에도 사므로 지금부터 시간을 나눠 tick을 여러 번 돌린다(최대 1,000번).
 * 패드·루퍼는 오프라인에 동작하지 않는다.
 */
import { D, type Decimal } from '../core/num';
import type { GameState } from '../core/state';
import { tick } from '../core/tick';

export const BASE_OFFLINE_CAP_SEC = 3600;
export const MAX_OFFLINE_STEPS = 1000;

/** 계획 3에서 작곡 트리·페달로 늘어난다 */
export function offlineCapSec(): number {
  return BASE_OFFLINE_CAP_SEC;
}

export interface OfflineResult {
  state: GameState;
  appliedSec: number;
  gained: Decimal;
}

export function applyOffline(s: GameState, elapsedSec: number): OfflineResult {
  if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) return { state: s, appliedSec: 0, gained: D(0) };
  const sec = Math.min(elapsedSec, offlineCapSec());
  const steps = Math.min(MAX_OFFLINE_STEPS, Math.max(1, Math.ceil(sec / 10)));
  let st = s;
  for (let i = 0; i < steps; i++) st = tick(st, sec / steps);
  return { state: st, appliedSec: sec, gained: st.totalEarned.sub(s.totalEarned) };
}
```

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/save/offline.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/save/offline.ts src/save/offline.test.ts
git commit -m "feat(save): 오프라인 진행(한도 1시간)"
```

---

### Task 14: Game (루프·행동·자동 저장)

**Files:**
- Create: `src/ui/game.ts`
- Test: `src/ui/game.test.ts`

- [ ] **Step 1: 실패하는 테스트**

```ts
// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { D } from '../core/num';
import { initialState } from '../core/state';
import { exportCode } from '../save/code';
import { SAVE_KEY, saveGame } from '../save/storage';
import { memoryStorage } from '../test/memoryStorage';
import { Game } from './game';

function setup(storage = memoryStorage(), wall = 1_000_000) {
  const clock = { perf: 5000, wall };
  const game = new Game({ perfNow: () => clock.perf, wallNow: () => clock.wall, storage });
  return { game, clock, storage };
}

describe('Game', () => {
  it('저장이 없으면 새 게임', () => {
    const { game } = setup();
    expect(game.getSnapshot().loadSource).toBe('new');
    expect(game.getSnapshot().state.notes.eq(0)).toBe(true);
  });

  it('시작 시각에 패드를 누르면 정박 2 ♪', () => {
    const { game } = setup();
    game.dispatch({ type: 'tap' });
    const snap = game.getSnapshot();
    expect(snap.state.notes.toNumber()).toBe(2);
    expect(snap.lastTap?.onBeat).toBe(true);
    expect(snap.tapSeq).toBe(1);
  });

  it('구독자에게 알리고 스냅숏을 새로 만든다', () => {
    const { game } = setup();
    let calls = 0;
    const off = game.subscribe(() => calls++);
    const before = game.getSnapshot();
    game.dispatch({ type: 'devAddNotes', amount: 15 });
    expect(calls).toBe(1);
    expect(game.getSnapshot()).not.toBe(before);
    off();
  });

  it('step은 흐른 시간만큼 진행(속도 배율 포함)', () => {
    const { game, clock } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 15 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' });
    clock.perf += 2000;
    game.step();
    expect(game.getSnapshot().state.notes.toNumber()).toBeCloseTo(1);
    game.dispatch({ type: 'devSpeed', speed: 10 });
    clock.perf += 2000;
    game.step();
    expect(game.getSnapshot().state.notes.toNumber()).toBeCloseTo(11);
  });

  it('30초마다 자동 저장', () => {
    const { game, clock, storage } = setup();
    game.step();
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    clock.wall += 30_000;
    game.step();
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
  });

  it('다시 열면 오프라인 진행을 알려 준다', () => {
    const storage = memoryStorage();
    const s = initialState();
    saveGame(storage, { ...s, owned: { ...s.owned, drums: 10 } }, 1_000_000);
    const { game } = setup(storage, 1_000_000 + 100_000);
    const snap = game.getSnapshot();
    expect(snap.loadSource).toBe('main');
    expect(snap.offline?.seconds).toBe(100);
    expect(snap.offline?.gained.toNumber()).toBeCloseTo(500);
    game.dispatch({ type: 'dismissOffline' });
    expect(game.getSnapshot().offline).toBeNull();
  });

  it('곡 완성하면 바로 저장', () => {
    const { game, storage } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    game.dispatch({ type: 'completeSong' });
    expect(game.getSnapshot().state.songsCompleted).toBe(1);
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
  });

  it('잘못된 세이브 코드는 안내만', () => {
    const { game } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 5 });
    game.dispatch({ type: 'importCode', code: 'hello' });
    const snap = game.getSnapshot();
    expect(snap.importError).toBe('Band Master 세이브 코드가 아닙니다');
    expect(snap.state.notes.toNumber()).toBe(5);
  });

  it('올바른 세이브 코드는 상태를 바꾸고 저장', () => {
    const { game, storage } = setup();
    const code = exportCode({ ...initialState(), notes: D(777) }, 1);
    game.dispatch({ type: 'importCode', code });
    expect(game.getSnapshot().state.notes.toNumber()).toBe(777);
    expect(game.getSnapshot().importError).toBeNull();
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
  });

  it('exportCode는 지금 상태를 코드로', () => {
    const { game } = setup();
    expect(game.exportCode().startsWith('BM1.')).toBe(true);
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/ui/game.test.ts`
Expected: FAIL — `Failed to resolve import "./game"`

- [ ] **Step 3: 구현 `src/ui/game.ts`**

```ts
/**
 * Game: 게임 하나의 실행 상태. 50ms 루프로 tick, 30초마다·탭을 떠날 때 저장,
 * 화면 행동(dispatch)을 core 함수로 옮긴다. React는 subscribe/getSnapshot으로 읽는다.
 * 시계는 밖에서 받는다(perfNow = 박자 판정용, wallNow = 저장 시각용) — 테스트에서 가짜 시계를 넣는다.
 */
import type { InstrumentId } from '../content/instruments';
import { buyInstrument, buyUpgrade } from '../core/buy';
import { D, type Decimal } from '../core/num';
import { completeSong } from '../core/song';
import { addNotes, initialPad, type GameState } from '../core/state';
import { tap, type TapResult } from '../core/tap';
import { tick } from '../core/tick';
import { exportCode, importCode } from '../save/code';
import { applyOffline } from '../save/offline';
import { SaveError } from '../save/serialize';
import { loadGame, saveGame, type LoadSource } from '../save/storage';

export const LOOP_MS = 50;
export const AUTOSAVE_MS = 30_000;

export interface GameDeps {
  perfNow: () => number;
  wallNow: () => number;
  storage: Storage;
}

export interface OfflineReport {
  seconds: number;
  gained: Decimal;
}

export interface Snapshot {
  state: GameState;
  /** 박 번호 0의 시각(perfNow 기준) */
  beatOriginMs: number;
  lastTap: TapResult | null;
  /** 센 클릭 수(화면 효과를 다시 틀 때 씀) */
  tapSeq: number;
  offline: OfflineReport | null;
  loadSource: LoadSource;
  importError: string | null;
  speed: number;
}

export type Action =
  | { type: 'tap' }
  | { type: 'buyInstrument'; id: InstrumentId }
  | { type: 'buyUpgrade'; id: string }
  | { type: 'completeSong' }
  | { type: 'importCode'; code: string }
  | { type: 'dismissOffline' }
  | { type: 'devAddNotes'; amount: number }
  | { type: 'devSpeed'; speed: number };

export class Game {
  private readonly deps: GameDeps;
  private snap: Snapshot;
  private readonly listeners = new Set<() => void>();
  private lastPerf: number;
  private lastSaveWall: number;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(deps: GameDeps) {
    this.deps = deps;
    const loaded = loadGame(deps.storage);
    let state = loaded.state;
    let offline: OfflineReport | null = null;
    if (loaded.savedAt !== null) {
      const r = applyOffline(state, (deps.wallNow() - loaded.savedAt) / 1000);
      state = r.state;
      if (r.appliedSec > 0) offline = { seconds: r.appliedSec, gained: r.gained };
    }
    this.lastPerf = deps.perfNow();
    this.lastSaveWall = deps.wallNow();
    this.snap = {
      state,
      beatOriginMs: this.lastPerf,
      lastTap: null,
      tapSeq: 0,
      offline,
      loadSource: loaded.source,
      importError: null,
      speed: 1,
    };
  }

  getSnapshot = (): Snapshot => this.snap;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  perfNow(): number {
    return this.deps.perfNow();
  }

  private set(patch: Partial<Snapshot>): void {
    this.snap = { ...this.snap, ...patch };
    for (const fn of this.listeners) fn();
  }

  dispatch(a: Action): void {
    const s = this.snap.state;
    switch (a.type) {
      case 'tap': {
        const r = tap(s, this.deps.perfNow(), this.snap.beatOriginMs);
        if (r.result.counted) this.set({ state: r.state, lastTap: r.result, tapSeq: this.snap.tapSeq + 1 });
        return;
      }
      case 'buyInstrument':
        this.set({ state: buyInstrument(s, a.id) });
        return;
      case 'buyUpgrade':
        this.set({ state: buyUpgrade(s, a.id) });
        return;
      case 'completeSong': {
        const next = completeSong(s);
        if (next === s) return;
        this.set({ state: next, lastTap: null });
        this.save();
        return;
      }
      case 'importCode':
        try {
          const r = importCode(a.code);
          this.set({ state: { ...r.state, pad: initialPad() }, importError: null, offline: null });
          this.save();
        } catch (e) {
          this.set({ importError: e instanceof SaveError ? e.message : '세이브 코드를 읽지 못했습니다' });
        }
        return;
      case 'dismissOffline':
        this.set({ offline: null });
        return;
      case 'devAddNotes':
        this.set({ state: addNotes(s, D(a.amount)) });
        return;
      case 'devSpeed':
        this.set({ speed: a.speed });
        return;
    }
  }

  /** 루프 한 번: 흐른 시간만큼 진행, 30초가 지났으면 저장 */
  step(): void {
    const now = this.deps.perfNow();
    const dt = ((now - this.lastPerf) / 1000) * this.snap.speed;
    this.lastPerf = now;
    const next = tick(this.snap.state, dt);
    if (next !== this.snap.state) this.set({ state: next });
    if (this.deps.wallNow() - this.lastSaveWall >= AUTOSAVE_MS) this.save();
  }

  save(): void {
    try {
      saveGame(this.deps.storage, this.snap.state, this.deps.wallNow());
    } catch {
      // 저장소가 꽉 찼거나 막힘 — 다음 저장 때 다시 시도
    }
    this.lastSaveWall = this.deps.wallNow();
  }

  exportCode(): string {
    return exportCode(this.snap.state, this.deps.wallNow());
  }

  start(): void {
    if (this.timer !== null) return;
    this.lastPerf = this.deps.perfNow();
    this.timer = setInterval(() => this.step(), LOOP_MS);
    document.addEventListener('visibilitychange', this.onHide);
    window.addEventListener('pagehide', this.onPageHide);
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    document.removeEventListener('visibilitychange', this.onHide);
    window.removeEventListener('pagehide', this.onPageHide);
  }

  private onHide = (): void => {
    if (document.visibilityState === 'hidden') this.save();
  };

  private onPageHide = (): void => {
    this.save();
  };
}
```

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/ui/game.test.ts`
Expected: PASS (10 tests)

- [ ] **Step 5: Commit**

```bash
git add src/ui/game.ts src/ui/game.test.ts
git commit -m "feat(ui): Game 루프·행동·자동 저장"
```

---

### Task 15: 화면

**Files:**
- Create: `src/ui/GameContext.tsx`, `src/ui/format.ts`, `src/ui/App.tsx`, `src/ui/TopBar.tsx`, `src/ui/BeatPad.tsx`, `src/ui/SongPanel.tsx`, `src/ui/InstrumentList.tsx`, `src/ui/UpgradeList.tsx`, `src/ui/SettingsPanel.tsx`, `src/ui/Notices.tsx`, `src/ui/DevPanel.tsx`, `src/styles.css`
- Modify: `src/main.tsx` (전체 교체)
- Test: `src/ui/format.test.ts`, `src/ui/App.test.tsx`

- [ ] **Step 1: 실패하는 테스트 `src/ui/format.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { formatDuration } from './format';

describe('formatDuration', () => {
  it.each([
    [0, '0초'],
    [45.7, '45초'],
    [60, '1분'],
    [125, '2분'],
    [3600, '1시간'],
    [3900, '1시간 5분'],
    [90000, '25시간'],
  ])('%s초 → %s', (sec, out) => {
    expect(formatDuration(sec)).toBe(out);
  });
});
```

- [ ] **Step 2: 실패하는 테스트 `src/ui/App.test.tsx`**

```tsx
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FIRST_SONG_GOAL } from '../content/songs';
import { memoryStorage } from '../test/memoryStorage';
import { App } from './App';
import { Game } from './game';
import { GameProvider } from './GameContext';

function setup() {
  const game = new Game({ perfNow: () => 1000, wallNow: () => 1_700_000_000_000, storage: memoryStorage() });
  render(
    <GameProvider game={game}>
      <App />
    </GameProvider>,
  );
  return { game, user: userEvent.setup() };
}

describe('App', () => {
  it('박자에 맞춰 패드를 누르면 음표 2', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: '박자 패드' }));
    expect(screen.getByLabelText('음표')).toHaveTextContent('2');
  });

  it('드럼을 산다', async () => {
    const { game, user } = setup();
    act(() => game.dispatch({ type: 'devAddNotes', amount: 15 }));
    await user.click(screen.getByRole('button', { name: '드럼 구매' }));
    expect(screen.getByLabelText('드럼 보유')).toHaveTextContent('1');
  });

  it('곡을 완성하면 작곡 포인트가 보인다', async () => {
    const { game, user } = setup();
    expect(screen.queryByLabelText('작곡 포인트')).toBeNull();
    act(() => game.dispatch({ type: 'devAddNotes', amount: FIRST_SONG_GOAL }));
    await user.click(screen.getByRole('button', { name: /곡 완성/ }));
    expect(screen.getByLabelText('작곡 포인트')).toHaveTextContent('1');
  });

  it('설정 탭에서 세이브 코드를 만든다', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('tab', { name: '설정' }));
    await user.click(screen.getByRole('button', { name: '세이브 코드 만들기' }));
    expect((screen.getByLabelText('내 세이브 코드') as HTMLTextAreaElement).value.startsWith('BM1.')).toBe(true);
  });

  it('잘못된 코드를 불러오면 안내', async () => {
    const { user } = setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByRole('tab', { name: '설정' }));
    await user.type(screen.getByLabelText('세이브 코드 붙여넣기'), 'hello');
    await user.click(screen.getByRole('button', { name: '불러오기' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Band Master 세이브 코드가 아닙니다');
  });
});
```

- [ ] **Step 3: 실패 확인**

Run: `npx vitest run src/ui/format.test.ts src/ui/App.test.tsx`
Expected: FAIL — `Failed to resolve import "./format"` / `"./App"`

- [ ] **Step 4: `src/ui/format.ts`**

```ts
/** 화면용 시간 표기: 45초 · 2분 · 1시간 5분 */
export function formatDuration(sec: number): string {
  const s = Math.floor(sec);
  if (s < 60) return `${s}초`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}
```

- [ ] **Step 5: `src/ui/GameContext.tsx`**

```tsx
/** React에서 Game을 읽는 통로. useGame()은 스냅숏이 바뀔 때마다 다시 그린다 */
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { Game, Snapshot } from './game';

const GameCtx = createContext<Game | null>(null);

export function GameProvider({ game, children }: { game: Game; children: ReactNode }) {
  return <GameCtx.Provider value={game}>{children}</GameCtx.Provider>;
}

export function useGame(): { game: Game; snap: Snapshot } {
  const game = useContext(GameCtx);
  if (!game) throw new Error('useGame은 GameProvider 안에서만 쓴다');
  const snap = useSyncExternalStore(game.subscribe, game.getSnapshot);
  return { game, snap };
}
```

- [ ] **Step 6: `src/ui/TopBar.tsx`**

```tsx
/** 위쪽 자원 표시: 음표·초당 생산, 곡을 하나라도 완성했으면 작곡 포인트 */
import { formatNum } from '../core/num';
import { totalRate } from '../core/production';
import { useGame } from './GameContext';

export function TopBar() {
  const { snap } = useGame();
  const s = snap.state;
  return (
    <header className="topbar">
      <h1 className="title">Band Master</h1>
      <div className="res">
        <span className="res-label">♪ 음표</span>
        <span className="res-value" aria-label="음표">
          {formatNum(s.notes)}
        </span>
        <span className="res-rate">초당 {formatNum(totalRate(s))}</span>
      </div>
      {s.songsCompleted > 0 && (
        <div className="res">
          <span className="res-label">작곡 포인트</span>
          <span className="res-value" aria-label="작곡 포인트">
            {formatNum(s.compositionPoints)}
          </span>
        </div>
      )}
    </header>
  );
}
```

- [ ] **Step 7: `src/ui/BeatPad.tsx`**

```tsx
/**
 * 박자 패드. 화면의 점 4개가 박을 보여 줘서 소리를 꺼도 박자를 맞출 수 있다.
 * 마우스·터치는 pointerdown, 키보드는 Space/Enter(꾹 누름 반복은 무시)로 누른다.
 */
import type { KeyboardEvent } from 'react';
import { beatInBar } from '../core/beat';
import { formatNum } from '../core/num';
import { useGame } from './GameContext';

export function BeatPad() {
  const { game, snap } = useGame();
  const s = snap.state;
  const beat = beatInBar(game.perfNow(), snap.beatOriginMs, s.song.bpm);
  const t = snap.lastTap;

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      game.dispatch({ type: 'tap' });
    }
  };

  let info = '박자에 맞춰 누르세요';
  if (t) info = t.onBeat ? `정박 ×${t.mult.toFixed(1)} · 콤보 ${t.combo} · +${formatNum(t.gain)}` : `박자 밖 ×1 · +${formatNum(t.gain)}`;

  return (
    <section className="pad-area">
      <div className="beat-dots" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={i === beat ? 'dot on' : 'dot'} />
        ))}
      </div>
      <button
        type="button"
        className={t?.onBeat ? 'pad pad-hit' : 'pad'}
        onPointerDown={() => game.dispatch({ type: 'tap' })}
        onKeyDown={onKeyDown}
      >
        박자 패드
      </button>
      <p className="pad-info">{info}</p>
      <p className="song-info">
        곡 {s.song.index + 1} · 락 · {s.song.bpm} BPM
      </p>
    </section>
  );
}
```

- [ ] **Step 8: `src/ui/SongPanel.tsx`**

```tsx
/** 곡 진행 막대(로그 눈금)와 곡 완성 버튼 */
import { formatNum } from '../core/num';
import { canCompleteSong, songGoal, songPoints } from '../core/song';
import { useGame } from './GameContext';

export function SongPanel() {
  const { game, snap } = useGame();
  const s = snap.state;
  const goal = songGoal();
  const ready = canCompleteSong(s);
  const pct = Math.min(100, (Math.max(0, s.songEarned.add(1).log10()) / goal.log10()) * 100);

  return (
    <section className="song-panel">
      <div className="song-progress" role="progressbar" aria-label="곡 진행" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(pct)}>
        <div className="song-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="song-progress-text">
        이번 곡 {formatNum(s.songEarned)} / {formatNum(goal)} ♪
      </p>
      <button type="button" className="primary" disabled={!ready} onClick={() => game.dispatch({ type: 'completeSong' })}>
        {ready ? `곡 완성 (+${formatNum(songPoints(s))} 작곡 포인트)` : '곡 완성'}
      </button>
      {ready && <p className="hint">곡을 완성하면 음표·악기·업그레이드가 처음으로 돌아가고 작곡 포인트를 받습니다.</p>}
    </section>
  );
}
```

- [ ] **Step 9: `src/ui/InstrumentList.tsx`**

```tsx
/** 악기 목록: 보이는 악기만, 보유 수·초당 생산·가격 버튼 */
import { INSTRUMENTS } from '../content/instruments';
import { instrumentCost, isInstrumentVisible } from '../core/buy';
import { formatNum } from '../core/num';
import { instrumentRate } from '../core/production';
import { useGame } from './GameContext';

export function InstrumentList() {
  const { game, snap } = useGame();
  const s = snap.state;
  return (
    <ul className="list">
      {INSTRUMENTS.filter((d) => isInstrumentVisible(s, d.id)).map((d) => {
        const cost = instrumentCost(s, d.id);
        return (
          <li key={d.id} className="row">
            <div className="row-main">
              <span className="row-name">{d.name}</span>
              <span className="row-owned" aria-label={`${d.name} 보유`}>
                {s.owned[d.id]}
              </span>
              <span className="row-sub">초당 {formatNum(instrumentRate(s, d.id))}</span>
            </div>
            <button
              type="button"
              aria-label={`${d.name} 구매`}
              disabled={s.notes.lt(cost)}
              onClick={() => game.dispatch({ type: 'buyInstrument', id: d.id })}
            >
              {formatNum(cost)} ♪
            </button>
          </li>
        );
      })}
    </ul>
  );
}
```

- [ ] **Step 10: `src/ui/UpgradeList.tsx`**

```tsx
/** 지금 살 수 있는 업그레이드 목록 */
import { UPGRADES } from '../content/upgrades';
import { isUpgradeAvailable } from '../core/buy';
import { D, formatNum } from '../core/num';
import { useGame } from './GameContext';

export function UpgradeList() {
  const { game, snap } = useGame();
  const s = snap.state;
  const list = UPGRADES.filter((u) => isUpgradeAvailable(s, u));
  if (list.length === 0) return <p className="empty">아직 살 수 있는 업그레이드가 없습니다.</p>;
  return (
    <ul className="list">
      {list.map((u) => (
        <li key={u.id} className="row">
          <div className="row-main">
            <span className="row-name">{u.name}</span>
            <span className="row-sub">{u.desc}</span>
          </div>
          <button
            type="button"
            aria-label={`${u.name} 구매`}
            disabled={s.notes.lt(u.cost)}
            onClick={() => game.dispatch({ type: 'buyUpgrade', id: u.id })}
          >
            {formatNum(D(u.cost))} ♪
          </button>
        </li>
      ))}
    </ul>
  );
}
```

- [ ] **Step 11: `src/ui/SettingsPanel.tsx`**

```tsx
/** 설정: 세이브 코드(두 PC 사이 옮기기)와 통계 */
import { useState } from 'react';
import { formatNum } from '../core/num';
import { formatDuration } from './format';
import { useGame } from './GameContext';

export function SettingsPanel() {
  const { game, snap } = useGame();
  const [code, setCode] = useState('');
  const [paste, setPaste] = useState('');
  const s = snap.state;

  const onImport = () => {
    if (!paste.trim()) return;
    if (!window.confirm('지금 진행을 이 세이브 코드의 진행으로 바꿉니다. 계속할까요?')) return;
    game.dispatch({ type: 'importCode', code: paste });
  };

  return (
    <section className="settings">
      <h2>세이브 코드</h2>
      <p className="hint">회사·집 PC 사이에 진행을 옮길 때 씁니다. 코드를 만들어 복사한 뒤, 다른 PC에서 붙여넣고 불러오세요.</p>
      <button type="button" onClick={() => setCode(game.exportCode())}>
        세이브 코드 만들기
      </button>
      {code && (
        <div className="code-box">
          <textarea readOnly value={code} aria-label="내 세이브 코드" rows={3} onFocus={(e) => e.currentTarget.select()} />
          <button type="button" onClick={() => void navigator.clipboard?.writeText(code)}>
            복사
          </button>
        </div>
      )}
      <textarea value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="세이브 코드 붙여넣기" rows={3} placeholder="BM1.…" />
      <button type="button" onClick={onImport}>
        불러오기
      </button>
      {snap.importError && (
        <p role="alert" className="error">
          {snap.importError}
        </p>
      )}

      <h2>통계</h2>
      <dl className="stats">
        <dt>지금까지 번 음표</dt>
        <dd>{formatNum(s.totalEarned)}</dd>
        <dt>완성한 곡</dt>
        <dd>{s.songsCompleted}</dd>
        <dt>게임 시간</dt>
        <dd>{formatDuration(s.playTimeSec)}</dd>
      </dl>
    </section>
  );
}
```

- [ ] **Step 12: `src/ui/Notices.tsx`**

```tsx
/** 알림: 자리 비운 동안 번 음표(1분 이상일 때), 깨진 저장 대신 백업을 불러왔을 때 */
import { useState } from 'react';
import { formatNum } from '../core/num';
import { formatDuration } from './format';
import { useGame } from './GameContext';

export function Notices() {
  const { game, snap } = useGame();
  const [backupSeen, setBackupSeen] = useState(false);
  const o = snap.offline;
  return (
    <>
      {o && o.seconds >= 60 && (
        <div className="notice" role="status">
          자리 비운 동안({formatDuration(o.seconds)}) +{formatNum(o.gained)} ♪
          <button type="button" onClick={() => game.dispatch({ type: 'dismissOffline' })}>
            닫기
          </button>
        </div>
      )}
      {snap.loadSource === 'backup' && !backupSeen && (
        <div className="notice warn" role="status">
          저장이 깨져 있어 직전 백업을 불러왔습니다.
          <button type="button" onClick={() => setBackupSeen(true)}>
            닫기
          </button>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 13: `src/ui/DevPanel.tsx`**

```tsx
/** 개발 빌드에서만 보이는 도구: 시간 빨리 감기, 음표 지급 */
import { D, formatNum } from '../core/num';
import { useGame } from './GameContext';

export function DevPanel() {
  const { game, snap } = useGame();
  if (!import.meta.env.DEV) return null;
  return (
    <details className="dev">
      <summary>개발 도구</summary>
      <div>
        속도:
        {[1, 10, 100].map((n) => (
          <button key={n} type="button" aria-pressed={snap.speed === n} onClick={() => game.dispatch({ type: 'devSpeed', speed: n })}>
            ×{n}
          </button>
        ))}
      </div>
      <div>
        음표:
        {[1e3, 1e6, 1e9].map((n) => (
          <button key={n} type="button" onClick={() => game.dispatch({ type: 'devAddNotes', amount: n })}>
            +{formatNum(D(n))}
          </button>
        ))}
      </div>
    </details>
  );
}
```

- [ ] **Step 14: `src/ui/App.tsx`**

```tsx
/** 화면 배치: 위 자원, 왼쪽 패드·곡, 오른쪽 탭(악기·업그레이드·설정) */
import { useState } from 'react';
import { BeatPad } from './BeatPad';
import { DevPanel } from './DevPanel';
import { InstrumentList } from './InstrumentList';
import { Notices } from './Notices';
import { SettingsPanel } from './SettingsPanel';
import { SongPanel } from './SongPanel';
import { TopBar } from './TopBar';
import { UpgradeList } from './UpgradeList';

type Tab = 'instruments' | 'upgrades' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'instruments', label: '악기' },
  { id: 'upgrades', label: '업그레이드' },
  { id: 'settings', label: '설정' },
];

export function App() {
  const [tab, setTab] = useState<Tab>('instruments');
  return (
    <div className="app">
      <TopBar />
      <Notices />
      <main className="main">
        <div className="left">
          <BeatPad />
          <SongPanel />
        </div>
        <div className="right">
          <nav className="tabs" role="tablist">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </nav>
          <div role="tabpanel">
            {tab === 'instruments' && <InstrumentList />}
            {tab === 'upgrades' && <UpgradeList />}
            {tab === 'settings' && <SettingsPanel />}
          </div>
        </div>
      </main>
      <DevPanel />
    </div>
  );
}
```

- [ ] **Step 15: `src/main.tsx` (전체 교체)**

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { Game } from './ui/game';
import { GameProvider } from './ui/GameContext';
import './styles.css';

const game = new Game({
  perfNow: () => performance.now(),
  wallNow: () => Date.now(),
  storage: window.localStorage,
});
game.start();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProvider game={game}>
      <App />
    </GameProvider>
  </StrictMode>,
);
```

- [ ] **Step 16: `src/styles.css`**

```css
/* 차분한 어두운 화면 — 하루 종일 켜 두어도 눈이 덜 피곤하게 */
:root {
  --bg: #15141c;
  --panel: #1f1d29;
  --line: #2e2b3d;
  --text: #e9e6f2;
  --muted: #9a95ad;
  --accent: #e0a458;
  --hit: #7fc8a9;
  --warn: #d98c8c;
  color-scheme: dark;
  font-family: system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif;
}

* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); }
button {
  font: inherit; color: var(--text); background: var(--panel);
  border: 1px solid var(--line); border-radius: 8px; padding: 6px 12px; cursor: pointer;
}
button:disabled { opacity: 0.4; cursor: default; }
button.primary { background: var(--accent); color: #1a1408; border-color: var(--accent); }
textarea { width: 100%; font: inherit; color: var(--text); background: var(--bg); border: 1px solid var(--line); border-radius: 8px; padding: 8px; }

.app { max-width: 1100px; margin: 0 auto; padding: 12px; }
.topbar { display: flex; gap: 24px; align-items: baseline; flex-wrap: wrap; padding-bottom: 12px; border-bottom: 1px solid var(--line); }
.title { font-size: 1.1rem; margin: 0; color: var(--accent); }
.res { display: flex; gap: 8px; align-items: baseline; }
.res-label, .res-rate { color: var(--muted); font-size: 0.85rem; }
.res-value { font-size: 1.4rem; font-variant-numeric: tabular-nums; }

.notice { margin-top: 12px; padding: 8px 12px; background: var(--panel); border-left: 3px solid var(--hit); border-radius: 6px; display: flex; gap: 12px; align-items: center; }
.notice.warn { border-left-color: var(--warn); }

.main { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; }
@media (max-width: 760px) { .main { grid-template-columns: 1fr; } }

.pad-area { text-align: center; padding: 16px; background: var(--panel); border-radius: 12px; }
.beat-dots { display: flex; justify-content: center; gap: 10px; margin-bottom: 12px; }
.dot { width: 12px; height: 12px; border-radius: 50%; background: var(--line); }
.dot.on { background: var(--accent); }
.pad { width: 180px; height: 180px; border-radius: 50%; font-size: 1.1rem; background: #2a2738; touch-action: manipulation; user-select: none; }
.pad:active { transform: scale(0.97); }
.pad-hit { box-shadow: 0 0 0 4px var(--hit); }
.pad-info { min-height: 1.4em; color: var(--muted); }
.song-info { color: var(--muted); font-size: 0.85rem; }

.song-panel { margin-top: 16px; padding: 16px; background: var(--panel); border-radius: 12px; }
.song-progress { height: 10px; background: var(--bg); border-radius: 5px; overflow: hidden; }
.song-progress-fill { height: 100%; background: var(--accent); }
.song-progress-text { color: var(--muted); font-size: 0.85rem; }
.hint { color: var(--muted); font-size: 0.85rem; }

.tabs { display: flex; gap: 6px; margin-bottom: 8px; }
.tabs [aria-selected='true'] { border-color: var(--accent); color: var(--accent); }
.list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 12px; background: var(--panel); border-radius: 8px; }
.row-main { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
.row-owned { color: var(--accent); font-variant-numeric: tabular-nums; }
.row-sub { color: var(--muted); font-size: 0.85rem; }
.empty { color: var(--muted); }

.settings { display: flex; flex-direction: column; gap: 8px; }
.settings h2 { font-size: 1rem; margin: 12px 0 0; }
.code-box { display: flex; gap: 8px; align-items: flex-start; }
.error { color: var(--warn); }
.stats { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; }
.stats dt { color: var(--muted); }
.stats dd { margin: 0; }

.dev { margin-top: 24px; color: var(--muted); }
.dev div { display: flex; gap: 6px; align-items: center; margin-top: 6px; }
```

- [ ] **Step 17: 통과 확인**

Run: `npx vitest run src/ui`
Expected: PASS (format 7 + App 5 + game 10)

Run: `npm run build`
Expected: 타입 오류 없이 빌드

- [ ] **Step 18: 눈으로 확인**

`.claude/launch.json`에 dev 서버 설정을 두고(이름 `band-master`, `npm run dev`, 포트 5173, url `http://localhost:5173`), 미리보기로 연다(주소 `http://localhost:5173/band-master/`). 확인할 것:
- 패드를 박자 점에 맞춰 누르면 "정박 ×2.0 · 콤보 1"이 나온다
- 드럼을 사면 초당 생산이 오른다
- 개발 도구 +1.00e9 → 곡 완성 → 작곡 포인트가 생긴다
- 새로 고침하면 진행이 남아 있다(자동 저장은 30초마다, 탭을 떠날 때도 저장)

```json
{
  "version": "0.0.1",
  "configurations": [
    { "name": "band-master", "runtimeExecutable": "npm", "runtimeArgs": ["run", "dev"], "port": 5173, "url": "http://localhost:5173" }
  ]
}
```

- [ ] **Step 19: Commit**

```bash
git add src .claude/launch.json
git commit -m "feat(ui): 패드·악기·업그레이드·곡·설정 화면"
```

---

### Task 16: 밸런스 시뮬레이터와 첫 곡 조정

가상 플레이어: 처음 앉아서 계속 플레이한다. 박마다 패드 1번(정박률 70%, 빗나가면 0.4박 늦게), 1초마다 tick, 본전 회수(가격 ÷ 늘어나는 초당 수입)가 가장 빠른 것을 살 수 있으면 산다(귀 훈련은 수입 계산에 안 잡혀 사지 않음).

**Files:**
- Create: `src/sim/bot.ts`
- Test: `src/sim/firstSong.test.ts`
- Modify: `src/content/songs.ts` (`FIRST_SONG_GOAL` 값만)

- [ ] **Step 1: 테스트 `src/sim/firstSong.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { FIRST_SONG_GOAL } from '../content/songs';
import { D, formatNum } from '../core/num';
import { simulate } from './bot';

const OPTS = { onBeatRate: 0.7, seed: 1 };

describe('밸런스: 첫 곡', () => {
  it('90분 계속 플레이해서 번 음표(FIRST_SONG_GOAL 조정 기준)', () => {
    const r = simulate({ ...OPTS, maxSec: 90 * 60, stopAtSong: false });
    console.log(`[sim] 90분 동안 번 음표: ${formatNum(r.state.songEarned)} (지금 FIRST_SONG_GOAL ${formatNum(D(FIRST_SONG_GOAL))})`);
    expect(r.state.songEarned.gt(0)).toBe(true);
  }, 60_000);

  it('첫 곡 완성: 계속 플레이하면 60~120분', () => {
    const r = simulate({ ...OPTS, maxSec: 6 * 3600, stopAtSong: true });
    console.log(`[sim] 첫 곡 완성: ${r.firstSongSec === null ? '6시간 안에 못 함' : `${(r.firstSongSec / 60).toFixed(1)}분`}`);
    expect(r.firstSongSec).not.toBeNull();
    expect(r.firstSongSec!).toBeGreaterThanOrEqual(60 * 60);
    expect(r.firstSongSec!).toBeLessThanOrEqual(120 * 60);
  }, 60_000);
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/sim`
Expected: FAIL — `Failed to resolve import "./bot"`

- [ ] **Step 3: 구현 `src/sim/bot.ts`**

```ts
/**
 * 밸런스 시뮬레이터용 가상 플레이어. 실제 게임 로직(src/core)만 쓴다.
 * 박마다 패드를 한 번 누르고(정박률 onBeatRate), 1초마다 tick, 본전이 가장 빨리 뽑히는 것부터 산다.
 * 계획 4에서 "틈틈이 확인형"(하루 5번 × 10분 + 오프라인)으로 넓힌다.
 */
import { INSTRUMENT_IDS, type InstrumentId } from '../content/instruments';
import { UPGRADES } from '../content/upgrades';
import { beatMs } from '../core/beat';
import { buyInstrument, buyUpgrade, instrumentCost, isInstrumentVisible, isUpgradeAvailable } from '../core/buy';
import { D, type Decimal } from '../core/num';
import { totalRate } from '../core/production';
import { canCompleteSong } from '../core/song';
import { initialState, type GameState } from '../core/state';
import { tap, tapBaseGain } from '../core/tap';
import { tick } from '../core/tick';

export interface SimOptions {
  onBeatRate: number;
  seed: number;
  maxSec: number;
  /** true면 첫 곡을 완성할 수 있게 되는 순간 멈춘다 */
  stopAtSong: boolean;
}

export interface SimResult {
  firstSongSec: number | null;
  state: GameState;
}

type Choice = { kind: 'instrument'; id: InstrumentId } | { kind: 'upgrade'; id: string };

/** 같은 seed면 늘 같은 난수열 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 패드 수입 어림값(평균 배율 ≈ 정박률 × 2.6 + 빗나감 × 1). 업그레이드 가치 비교에만 쓴다 */
function padIncomePerSec(s: GameState, onBeatRate: number): number {
  const tapsPerSec = 1000 / beatMs(s.song.bpm);
  const avgMult = onBeatRate * 2.6 + (1 - onBeatRate);
  return tapsPerSec * avgMult * tapBaseGain(s).toNumber();
}

function income(s: GameState, onBeatRate: number): number {
  return totalRate(s).toNumber() + padIncomePerSec(s, onBeatRate);
}

function choices(s: GameState): Choice[] {
  const inst: Choice[] = INSTRUMENT_IDS.filter((id) => isInstrumentVisible(s, id)).map((id) => ({ kind: 'instrument', id }));
  const upg: Choice[] = UPGRADES.filter((u) => u.effect.kind !== 'beatWindow' && isUpgradeAvailable(s, u)).map((u) => ({ kind: 'upgrade', id: u.id }));
  return [...inst, ...upg];
}

function costOf(s: GameState, c: Choice): Decimal {
  return c.kind === 'instrument' ? instrumentCost(s, c.id) : D(UPGRADES.find((u) => u.id === c.id)!.cost);
}

function apply(s: GameState, c: Choice): GameState {
  return c.kind === 'instrument' ? buyInstrument(s, c.id) : buyUpgrade(s, c.id);
}

/** 본전 회수 시간(가격 ÷ 늘어나는 초당 수입)이 가장 짧은 선택 */
export function bestChoice(s: GameState, onBeatRate: number): Choice | null {
  const before = income(s, onBeatRate);
  let best: Choice | null = null;
  let bestPayback = Infinity;
  for (const c of choices(s)) {
    const cost = costOf(s, c);
    const gain = income(apply({ ...s, notes: cost }, c), onBeatRate) - before;
    if (gain <= 0) continue;
    const payback = cost.toNumber() / gain;
    if (payback < bestPayback) {
      bestPayback = payback;
      best = c;
    }
  }
  return best;
}

export function simulate(o: SimOptions): SimResult {
  const rand = mulberry32(o.seed);
  let s = initialState();
  for (let t = 0; t < o.maxSec; t++) {
    const b = beatMs(s.song.bpm);
    for (let k = Math.ceil((t * 1000) / b); k * b < (t + 1) * 1000; k++) {
      const hit = rand() < o.onBeatRate;
      s = tap(s, k * b + (hit ? 0 : b * 0.4), 0).state;
    }
    s = tick(s, 1);
    for (let c = bestChoice(s, o.onBeatRate); c && s.notes.gte(costOf(s, c)); c = bestChoice(s, o.onBeatRate)) {
      const next = apply(s, c);
      if (next === s) break; // 살 수 없었으면(있어서는 안 되지만) 무한 반복 방지
      s = next;
    }
    if (o.stopAtSong && canCompleteSong(s)) return { firstSongSec: t + 1, state: s };
  }
  return { firstSongSec: null, state: s };
}
```

- [ ] **Step 4: 돌려서 숫자 보기**

Run: `npm run sim`
Expected: 첫 테스트 PASS, 출력에 `[sim] 90분 동안 번 음표: X`. 두 번째 테스트는 지금 목표(1e9)에 따라 PASS 또는 FAIL.

- [ ] **Step 5: 첫 곡 목표 맞추기**

두 번째 테스트가 FAIL이면 `src/content/songs.ts`의 `FIRST_SONG_GOAL` **값만** 바꾼다:
- Step 4에 찍힌 X(90분 동안 번 음표)를 유효숫자 한 자리로 내림해서 넣는다. 예: X = 3.74e8 → `FIRST_SONG_GOAL = 3e8`
- 다시 `npm run sim`. 첫 곡이 60~120분 안에 들어오면 끝
- 그래도 벗어나면 120분 쪽으로 넘었으면 목표를 반으로, 60분보다 빠르면 두 배로 바꿔 다시 돌린다(최대 5번). 5번 안에 안 되면 멈추고 HANDOFF "미룬 메모"에 출력 값을 적고 사용자에게 알린다(테스트 범위를 넓히지 않는다)

이 값은 다른 테스트(`song.test.ts`, `App.test.tsx`)가 `FIRST_SONG_GOAL`을 읽으므로 그대로 통과한다.

- [ ] **Step 6: 전체 테스트**

Run: `npx vitest run`
Expected: 전부 PASS

- [ ] **Step 7: Commit**

```bash
git add src/sim src/content/songs.ts
git commit -m "feat(sim): 첫 곡 밸런스 시뮬레이터와 목표 조정"
```

커밋 메시지 본문에 시뮬레이터 결과(첫 곡 몇 분, `FIRST_SONG_GOAL` 값)를 한 줄 적는다.

---

### Task 17: 배포 설정과 문서

**Files:**
- Create: `.github/workflows/deploy.yml`
- Modify: `CLAUDE.md`, `docs/HANDOFF.md`

- [ ] **Step 1: `.github/workflows/deploy.yml`**

```yaml
# main에 push하면 테스트 → 빌드 → GitHub Pages 배포.
# 저장소 Settings → Pages → Source를 "GitHub Actions"로 한 번 바꿔야 한다(사용자).
name: Deploy

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - name: 테스트
        run: npx vitest run
      - name: 빌드
        run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 2: `CLAUDE.md`의 `## 규칙` 위에 명령·코드 지도 추가**

```markdown
## 명령

- `npm run dev` — 개발 서버(http://localhost:5173/band-master/), 개발 도구(시간 ×10·×100, 음표 지급)가 보인다
- `npx vitest run` — 전체 테스트(밸런스 시뮬레이터 포함)
- `npm run sim` — 시뮬레이터만, 결과 숫자를 출력
- `npm run build` — 타입 검사 + 배포 빌드(`dist/`)
- 커밋 전에 `npx vitest run`과 `npm run build`가 모두 통과해야 한다

## 코드 지도

`src/content`(숫자 표) → `src/core`(순수 게임 로직: 상태·생산·구매·패드·tick·곡 완성) → `src/save`(직렬화·저장소·세이브 코드·오프라인) → `src/ui`(`game.ts` 루프·행동, React 화면) · `src/sim`(가상 플레이어, 분량 테스트). 각 파일 맨 위 한국어 주석이 설명서다.
```

- [ ] **Step 3: `docs/HANDOFF.md` 전체 교체**

`<첫 곡 분>`과 `<목표값>`은 Task 16 커밋 메시지에 적은 실제 값으로 채운다.

```markdown
# 인수인계 — 현재 상태와 다음 할 일

- 최종 갱신: 2026-12-08

## 1. 지금 상태

- 계획 1(핵심 루프) 완료: 박자 패드·악기 5종·업그레이드 15개·곡 완성·저장/백업/세이브 코드·오프라인(1시간)·화면·개발 도구·첫 곡 시뮬레이터
- 소리 없음(계획 2)
- 첫 곡 시뮬레이터: 계속 플레이 기준 <첫 곡 분>분, `FIRST_SONG_GOAL = <목표값>`
- 설계서 `docs/superpowers/specs/2026-12-08-band-master-design.md`, 계획 `docs/superpowers/plans/`

## 2. 다음 할 일

1. 사용자가 직접 플레이해 보고 느낌 확인(패드 판정, 초반 속도)
2. 계획 2 작성: 배경 잼(오디오 시계 통합, jamSpec, 락·블루스 패턴, 신스 대체, SF2, 믹서·BGM 원칙, 패드 소리, 음소거·볼륨)
3. 계획 3: 진행 시스템 / 계획 4: 나머지 장르 패턴 + 전체 밸런스

## 3. 미룬 메모

- 자동 세이브 동기화(GitHub Gist 등)는 v1 뒤 후보

## 4. 다른 PC에서 시작하는 법

1. `git clone https://github.com/songminhyeong1-sys/band-master C:\dev\band-master`
2. `npm install`
3. `npx vitest run`으로 확인 → `npm run dev`
4. 이 파일과 설계서를 읽고 이어 간다
```

- [ ] **Step 4: 최종 확인**

Run: `npx vitest run`
Expected: 전부 PASS

Run: `npm run build`
Expected: 오류 없음

- [ ] **Step 5: Commit**

```bash
git add .github CLAUDE.md docs/HANDOFF.md
git commit -m "chore: Pages 배포 설정과 인수인계 갱신"
```

- [ ] **Step 6: GitHub에 올리기 (저장소가 있을 때)**

사용자가 GitHub 웹에서 공개 저장소 `band-master`를 README·.gitignore·License 없이 만들었는지 묻는다. 만들었으면:

```bash
git remote add origin https://github.com/songminhyeong1-sys/band-master.git
git push -u origin main
```

그 뒤 사용자에게 저장소 Settings → Pages → Source를 "GitHub Actions"로 바꿔 달라고 안내한다. 아직 없으면 이 단계는 건너뛰고 HANDOFF "다음 할 일"에 남긴다.

---

## 자체 점검 결과 (계획 작성 시)

- 설계서 범위 중 계획 1이 맡는 것: 1.1(음표·작곡 포인트), 1.2 패드, 1.3 악기·시너지·마일스톤·업그레이드, 1.4 곡 완성(트리 제외), 1.8 오프라인(한도 1시간 고정), 1.9 첫 곡 분량, 2 화면(작곡·선곡·앨범 탭 제외), 4 기술 구조·저장·예외·배포, 5.1 자동 테스트(오디오 제외), 5.2 시뮬레이터(첫 곡까지) — 모두 Task 2~17에 있다
- 계획 2~4로 넘긴 것: 3 소리 전부, 1.4 작곡 트리, 1.5 앨범, 1.6 자동화, 1.7 선곡, 1.9 앨범·엔딩 분량
```
