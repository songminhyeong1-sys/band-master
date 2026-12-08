import { describe, expect, it } from 'vitest';
import { D } from './num';
import { initialState, type GameState } from './state';
import { mulberry32 } from './rng';
import { OFF_BEAT_MULT, tap, tapBaseGain, tapMultiplier } from './tap';

/** 120 BPM(한 박 500ms), 기준점 0 */
function s120(patch: Partial<GameState> = {}): GameState {
  return { ...initialState(), song: { index: 0, bpm: 120, meter: 4 }, ...patch };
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
  it('박자 밖이면 기본 획득 × 0.25, 콤보 0', () => {
    const base = tapBaseGain(s120()).toNumber();
    const r = tapAll(s120(), [0, 500, 1250]);
    expect(r.result).toMatchObject({ counted: true, onBeat: false, mult: OFF_BEAT_MULT, combo: 0 });
    expect(r.result.gain.toNumber()).toBeCloseTo(base * 0.25);
  });
  it('같은 가까운 박 안에서는 16분 칸이 달라도 두 번째는 세지 않는다', () => {
    const first = tap(s120(), 0, 0);
    const second = tap(first.state, 130, 0); // 다른 16분 칸, 같은 박
    expect(second.result.counted).toBe(false);
    expect(second.state).toBe(first.state);
    const early = tap(first.state, -200, 0); // 박 0의 다른 쪽
    expect(early.result.counted).toBe(false);
  });
  it('같은 박·더 이른 박의 오래된 시각은 세지 않는다', () => {
    const first = tap(s120(), 500, 0); // 박 1
    expect(tap(first.state, 480, 0).result.counted).toBe(false); // 같은 박, 더 이른 시각
    expect(tap(first.state, 20, 0).result.counted).toBe(false); // 더 이른 박(0)
  });
  it('다음 박으로 넘어가면 다시 센다', () => {
    const first = tap(s120(), 0, 0);
    expect(tap(first.state, 260, 0).result.counted).toBe(true); // 가장 가까운 박 = 1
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

describe('연타 대 박자 맞추기', () => {
  it('박당 4회 무작위 연타는 박자 맞춰 치는 것의 60% 미만', () => {
    const beats = 400;
    const b = 500;
    // 연타: 무작위 위상 하나를 정해 125ms마다 계속
    const rm = mulberry32(7);
    const phase = rm() * b;
    let mash = s120();
    for (let t = phase; t < beats * b; t += b / 4) mash = tap(mash, t, 0).state;
    // 리듬: 박마다 1회, 70% 박자 안(±40ms), 30% 박자 밖(150~250ms)
    const rr = mulberry32(11);
    let rhythm = s120();
    for (let k = 0; k < beats; k++) {
      const inBeat = rr() < 0.7;
      const off = inBeat ? (rr() * 2 - 1) * 40 : (150 + rr() * 100) * (rr() < 0.5 ? -1 : 1);
      rhythm = tap(rhythm, k * b + off, 0).state;
    }
    const ratio = mash.notes.toNumber() / rhythm.notes.toNumber();
    console.log(`[tap] 연타/리듬 = ${ratio.toFixed(3)} (연타 ${mash.notes.toNumber().toFixed(0)}, 리듬 ${rhythm.notes.toNumber().toFixed(0)})`);
    expect(ratio).toBeLessThan(0.6);
  });
});

describe('패드 배율', () => {
  it('padMult 2면 tapBaseGain 2배', () => {
    const s = s120();
    expect(tapBaseGain({ ...s, tree: ['t-pad1'] }).toNumber()).toBe(tapBaseGain(s).toNumber() * 2);
  });
});

describe('새 곡 기준점 앞 클릭(리드인)', () => {
  it('100ms 앞 클릭은 박 0으로 센다(박자 밖), 기준점 클릭은 같은 박이라 무시', () => {
    const a = tap(s120(), -100, 0);
    expect(a.result.counted).toBe(true);
    expect(a.result.onBeat).toBe(false);
    expect(Object.is(a.state.pad.lastTapBeat, 0)).toBe(true);
    expect(tap(a.state, 0, 0).result.counted).toBe(false);
  });
  it('반 박보다 앞 클릭은 박 -1이므로 기준점 클릭(박 0)은 정박으로 센다', () => {
    const a = tap(s120(), -300, 0); // -0.6박 → 박 -1
    expect(a.state.pad.lastTapBeat).toBe(-1);
    const b = tap(a.state, 0, 0);
    expect(b.result.counted).toBe(true);
    expect(b.result.onBeat).toBe(true);
  });
});
