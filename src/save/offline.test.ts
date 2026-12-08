import { describe, expect, it } from 'vitest';
import { D } from '../core/num';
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

describe('applyOffline과 매니저', () => {
  function withManagers(on: boolean): GameState {
    const s = initialState();
    return {
      ...s,
      songsCompleted: 5, // managerRhythm 해금
      owned: { ...s.owned, drums: 5 },
      notes: D(500),
      songEarned: D(500),
      managers: { ...s.managers, managerRhythm: on },
    };
  }
  it('1시간 오프라인에 매니저가 사서 매니저 없을 때보다 더 번다', () => {
    const on = applyOffline(withManagers(true), 3600);
    const off = applyOffline(withManagers(false), 3600);
    expect(on.state.owned.drums + on.state.owned.bass).toBeGreaterThan(off.state.owned.drums + off.state.owned.bass);
    expect(on.gained.gt(off.gained)).toBe(true);
  });
  it('nowWall을 넘기면 자동 곡 완성도 오프라인에 돈다', () => {
    const s0 = initialState();
    const s: GameState = {
      ...s0,
      albumsReleased: 1,
      owned: { ...s0.owned, drums: 10 },
      autoComplete: { enabled: true, minPoints: 1 },
      songEarned: D(1e30),
    };
    expect(applyOffline(s, 100).state.songsCompleted).toBe(0);
    expect(applyOffline(s, 100, 777).state.songsCompleted).toBeGreaterThan(0);
  });
  it('트리가 비어 있어도 일찍 자동 곡 완성한 뒤 1시간 동안 계속 번다', () => {
    const s0 = initialState();
    const s: GameState = {
      ...s0,
      songsCompleted: 10,
      albumsReleased: 1,
      tree: [],
      autoComplete: { enabled: true, minPoints: 1 },
      songEarned: D(1e30),
    };
    const r = applyOffline(s, 3600, 777);
    expect(r.state.songsCompleted).toBe(11);
    // 새 곡에서 번 음표(곡 완성 뒤 1시간 거의 전부)
    expect(r.state.songEarned.toNumber()).toBeGreaterThan(10_000);
  });
});
