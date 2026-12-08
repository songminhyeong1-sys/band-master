import { describe, expect, it } from 'vitest';
import { initialState, type GameState } from '../core/state';
import { BASE_OFFLINE_CAP_SEC, applyOffline, offlineCapSec } from './offline';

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

describe('오프라인 한도 확장', () => {
  it('트리 t-offline1이면 2시간까지', () => {
    const r = applyOffline({ ...drums10(), tree: ['t-offline1'] }, 10 * 3600);
    expect(offlineCapSec({ ...drums10(), tree: ['t-offline1'] })).toBe(7200);
    expect(r.appliedSec).toBe(7200);
  });
});
