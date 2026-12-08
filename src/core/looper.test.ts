import { describe, expect, it } from 'vitest';
import { looperGain, recordTap, rollLooper } from './looper';
import { NEVER, initialState, type GameState } from './state';

/** looper 해금(곡 3개 완성), 120 BPM(마디 2초) */
function unlocked(): GameState {
  const s = initialState();
  return { ...s, songsCompleted: 3, song: { ...s.song, bpm: 120 } };
}

describe('루퍼', () => {
  it('해금 전에는 녹음·롤·획득이 모두 무시된다', () => {
    const s = initialState();
    expect(recordTap(s, 0, 2)).toBe(s);
    expect(rollLooper({ ...s, looper: { bar: 0, taking: [2], loop: [] } }, 1).looper.loop).toEqual([]);
    expect(looperGain({ ...s, looper: { bar: 0, taking: [], loop: [2] } }, 10).eq(0)).toBe(true);
  });

  it('같은 마디 클릭 셋은 taking에 쌓이고, 다음 마디 첫 클릭에 loop가 된다', () => {
    let s = unlocked();
    s = recordTap(s, 0, 2);
    s = recordTap(s, 1, 2.2);
    s = recordTap(s, 3, 2.4);
    expect(s.looper).toEqual({ bar: 0, taking: [2, 2.2, 2.4], loop: [] });
    s = recordTap(s, 4, 2); // 마디 1의 첫 박
    expect(s.looper).toEqual({ bar: 1, taking: [2], loop: [2, 2.2, 2.4] });
  });

  it('rollLooper로도 taking이 loop로 올라간다', () => {
    let s = unlocked();
    s = recordTap(s, 1, 2);
    s = recordTap(s, 2, 2.2);
    s = rollLooper(s, 0); // 같은 마디: 변화 없음
    expect(s.looper.loop).toEqual([]);
    s = rollLooper(s, 1);
    expect(s.looper).toEqual({ bar: 1, taking: [], loop: [2, 2.2] });
  });

  it('빈 마디는 loop를 지우지 않는다(마지막 녹음 유지)', () => {
    let s = unlocked();
    s = recordTap(s, 0, 2);
    s = rollLooper(s, 1);
    const kept = s;
    s = rollLooper(s, 2);
    s = rollLooper(s, 5);
    expect(s).toBe(kept);
    expect(s.looper.loop).toEqual([2]);
    // 빈 마디를 건너뛰고 다시 녹음하면 그때 교체된다
    s = recordTap(s, 24, 3);
    expect(s.looper.loop).toEqual([2]);
    s = recordTap(s, 28, 3);
    expect(s.looper.loop).toEqual([3]);
  });

  it('녹음 전 상태는 NEVER이고 롤해도 그대로', () => {
    const s = unlocked();
    expect(s.looper.bar).toBe(NEVER);
    expect(rollLooper(s, 3)).toBe(s);
  });

  it('looperGain: 120 BPM(마디 2초), loop [2, 2.2], 효율 0.5, base 1 → 10초에 10.5', () => {
    const s = { ...unlocked(), looper: { bar: 1, taking: [], loop: [2, 2.2] } };
    expect(looperGain(s, 10).toNumber()).toBeCloseTo(10.5, 9);
  });

  it('loop가 비었거나 시간이 0 이하면 0', () => {
    expect(looperGain(unlocked(), 10).eq(0)).toBe(true);
    const s = { ...unlocked(), looper: { bar: 1, taking: [], loop: [2] } };
    expect(looperGain(s, 0).eq(0)).toBe(true);
    expect(looperGain(s, -1).eq(0)).toBe(true);
  });
});
