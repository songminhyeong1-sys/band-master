import { describe, expect, it } from 'vitest';
import { MANAGER_MAX_BUYS_PER_TICK } from '../content/balance';
import { runAutoComplete, runAutoUpgrades, runManagers } from './automation';
import { instrumentCost } from './buy';
import { D } from './num';
import { songGoal } from './song';
import { initialState, type GameState } from './state';

/** 곡을 songs곡 끝낸 상태에 음표·이번 곡 번 양을 준다 */
function base(songs: number, notes: number, over: Partial<GameState> = {}): GameState {
  return { ...initialState(), songsCompleted: songs, notes: D(notes), songEarned: D(notes), ...over };
}

/** 테스트용 독립 계산: 드럼·베이스 중 싼 것을 돈이 허락하는 만큼 산다(같은 값이면 드럼) */
function expectedGreedy(notes: number): { drums: number; bass: number } {
  let d = 0;
  let b = 0;
  let n = notes;
  for (;;) {
    const cd = Math.ceil(15 * 1.15 ** d);
    const cb = Math.ceil(200 * 1.16 ** b);
    const useDrums = cd <= cb;
    const c = useDrums ? cd : cb;
    if (c > n) return { drums: d, bass: b };
    n -= c;
    if (useDrums) d++;
    else b++;
  }
}

describe('runManagers', () => {
  it('매니저 해금 전엔 안 산다', () => {
    const s0 = base(4, 100000);
    expect(runManagers(s0)).toBe(s0);
  });
  it('해금·켜짐이면 가장 싼 드럼·베이스를 돈이 허락하는 만큼 산다', () => {
    const s = runManagers(base(5, 3000));
    const e = expectedGreedy(3000);
    expect(e.drums).toBeGreaterThan(0);
    expect(e.bass).toBeGreaterThan(0);
    expect(s.owned.drums).toBe(e.drums);
    expect(s.owned.bass).toBe(e.bass);
    expect(s.owned.rhythm).toBe(0);
    // 더 살 수 없다: 남은 돈이 맡은 악기의 다음 가격보다 작다
    expect(s.notes.lt(instrumentCost(s, 'drums'))).toBe(true);
    expect(s.notes.lt(instrumentCost(s, 'bass'))).toBe(true);
  });
  it('꺼 두면 안 산다', () => {
    const s0 = base(5, 1000);
    const off = { ...s0, managers: { ...s0.managers, managerRhythm: false } };
    expect(runManagers(off)).toBe(off);
  });
  it('managerRhythm만 해금이면 리듬기타는 안 산다', () => {
    // 이번 곡에 3000 이상 벌어 리듬기타가 보이는 상태
    const s = runManagers(base(5, 1e7));
    expect(s.owned.rhythm).toBe(0);
    expect(s.owned.keys).toBe(0);
    expect(s.owned.drums + s.owned.bass).toBeGreaterThan(0);
  });
  it('managerHarmony가 열리면 리듬기타·키보드도 산다', () => {
    const s = runManagers(base(7, 1e7));
    expect(s.owned.rhythm).toBeGreaterThan(0);
    expect(s.owned.keys).toBeGreaterThan(0);
    expect(s.owned.lead).toBe(0);
  });
  it('보이지 않는 악기는 안 산다', () => {
    // 이번 곡 번 양이 0이면 베이스(기본가의 절반 100 필요)는 안 보인다
    const s = runManagers(base(5, 1000, { songEarned: D(0) }));
    expect(s.owned.bass).toBe(0);
    expect(s.owned.drums).toBeGreaterThan(0);
  });
  it('가격이 같으면 INSTRUMENT_IDS 순서(드럼이 먼저)', () => {
    // 드럼 가격이 베이스와 같아지도록 맞추기 어려우므로 가격 규칙만 확인: 돈이 정확히 드럼 한 대치면 드럼만
    const s = runManagers(base(5, 15));
    expect(s.owned).toMatchObject({ drums: 1, bass: 0 });
  });
  it('한 번에 MANAGER_MAX_BUYS_PER_TICK개까지만', () => {
    const s = runManagers(base(5, 1e30));
    expect(s.owned.drums + s.owned.bass).toBe(MANAGER_MAX_BUYS_PER_TICK);
  });
});

describe('runAutoUpgrades', () => {
  const unlocked = (notes: number, over: Partial<GameState> = {}) => base(9, notes, over);
  it('해금 전이거나 꺼 두면 안 산다', () => {
    const o = { owned: { ...initialState().owned, drums: 10 } };
    const s0 = base(8, 1e9, o);
    expect(runAutoUpgrades(s0)).toBe(s0);
    const s1 = unlocked(1e9, o);
    const off = { ...s1, managers: { ...s1.managers, autoUpgrades: false } };
    expect(runAutoUpgrades(off)).toBe(off);
  });
  it('requires를 만족하는 것만 산다', () => {
    const s = runAutoUpgrades(unlocked(1e9, { owned: { ...initialState().owned, drums: 10 } }));
    expect(s.upgrades).toContain('drums-x2');
    expect(s.upgrades).toContain('pad-1');
    expect(s.upgrades).not.toContain('drums-x3'); // 드럼 25대 필요
    expect(s.upgrades).not.toContain('bass-x2'); // 베이스 10대 필요
  });
  it('싼 것부터 산다(비싼 것 먼저 사서 싼 것을 놓치지 않는다)', () => {
    // 600 중 pad-1(500)을 먼저 사면 drums-x2(100)가 부족하다. 싼 것부터면 drums-x2 하나만(남은 499 < 500)
    const s = runAutoUpgrades(unlocked(599, { owned: { ...initialState().owned, drums: 10 } }));
    expect(s.upgrades).toEqual(['drums-x2']);
    expect(s.notes.toNumber()).toBe(499);
  });
  it('살 것이 없으면 같은 상태', () => {
    const s0 = unlocked(10);
    expect(runAutoUpgrades(s0)).toBe(s0);
  });
});

describe('runAutoComplete', () => {
  /** 앨범 1장 발매 상태(곡 목표 ×10)에서 목표의 mult배를 번 상태 */
  const ready = (over: Partial<GameState> = {}, mult = 4): GameState => {
    const s: GameState = { ...initialState(), albumsReleased: 1, autoComplete: { enabled: true, minPoints: 1 } };
    return { ...s, songEarned: songGoal(s).mul(mult), ...over }; // mult 4 → 포인트 2
  };
  it('해금 전엔 안 한다', () => {
    const s0 = ready({ albumsReleased: 0 });
    expect(runAutoComplete(s0, 7)).toBe(s0);
  });
  it('꺼 두면 안 한다', () => {
    const s0 = ready({ autoComplete: { enabled: false, minPoints: 1 } });
    expect(runAutoComplete(s0, 7)).toBe(s0);
  });
  it('목표에 못 미치면 안 한다', () => {
    const s0 = ready({}, 0.5);
    expect(runAutoComplete(s0, 7)).toBe(s0);
  });
  it('포인트가 minPoints보다 적으면 안 한다', () => {
    const s0 = ready({ autoComplete: { enabled: true, minPoints: 3 } });
    expect(runAutoComplete(s0, 7)).toBe(s0);
  });
  it('조건이 맞으면 곡을 완성한다(완성 시각은 nowWall)', () => {
    const s = runAutoComplete(ready(), 12345);
    expect(s.songsCompleted).toBe(1);
    expect(s.song.index).toBe(1);
    expect(s.history[0]?.completedAt).toBe(12345);
  });
  it('포인트가 minPoints와 같으면 한다', () => {
    const s = runAutoComplete(ready({ autoComplete: { enabled: true, minPoints: 2 } }), 1);
    expect(s.songsCompleted).toBe(1);
  });
});
