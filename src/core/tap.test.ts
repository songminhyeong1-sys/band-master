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
