import { describe, expect, it } from 'vitest';
import { D } from './num';
import { songGoal } from './song';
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

describe('tick과 자동화', () => {
  it('생산한 음표로 같은 tick에서 매니저가 산다', () => {
    const s0 = { ...initialState(), songsCompleted: 5 };
    const s = tick({ ...s0, owned: { ...s0.owned, drums: 10 }, notes: D(0) }, 20); // 5/초 × 20 = 100 ♪ → 드럼 10대 다음 가격 61
    expect(s.owned.drums).toBeGreaterThan(10);
  });
  it('자동 곡 완성은 nowWall이 있을 때만', () => {
    let s0: GameState = {
      ...initialState(),
      albumsReleased: 1,
      autoComplete: { enabled: true, minPoints: 1 },
    };
    s0 = { ...s0, songEarned: songGoal(s0).mul(4) };
    expect(tick(s0, 1).songsCompleted).toBe(0);
    expect(tick(s0, 1, 99).songsCompleted).toBe(1);
  });
  it('자동 곡 완성 뒤 같은 tick에서 매니저가 시작 음표로 다시 산다', () => {
    // 곡 5개 완성(매니저 열림), 앨범 1장(자동 완성 열림), 선급금(곡 시작 100 ♪)
    let s0: GameState = {
      ...initialState(),
      songsCompleted: 5,
      albumsReleased: 1,
      tree: ['t-mult1', 't-start1'],
      autoComplete: { enabled: true, minPoints: 1 },
    };
    s0 = { ...s0, songEarned: songGoal(s0).mul(4) };
    const s = tick(s0, 0.05, 99);
    expect(s.songsCompleted).toBe(6);
    expect(s.owned.drums).toBeGreaterThan(0);
  });
  it('트리가 비어도(앨범 발매 직후) 자동 곡 완성 뒤 계속 번다', () => {
    let s0: GameState = {
      ...initialState(),
      songsCompleted: 10,
      albumsReleased: 1,
      tree: [],
      autoComplete: { enabled: true, minPoints: 1 },
    };
    s0 = { ...s0, songEarned: songGoal(s0).mul(4) };
    let s = tick(s0, 0.05, 99);
    expect(s.songsCompleted).toBe(11);
    expect(s.owned.drums).toBeGreaterThan(0);
    const before = s.totalEarned;
    for (let i = 0; i < 60; i++) s = tick(s, 1, 99);
    expect(s.totalEarned.gt(before)).toBe(true);
  });
});
