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
