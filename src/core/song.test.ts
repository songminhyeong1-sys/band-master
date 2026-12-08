import { describe, expect, it } from 'vitest';
import { BASE_START_NOTES } from '../content/balance';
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
    expect(songGoal(initialState()).eq(FIRST_SONG_GOAL)).toBe(true);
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
    const s = completeSong(earned(4), 0);
    expect(s.notes.eq(BASE_START_NOTES)).toBe(true); // 트리 없음 → 바닥값
    expect(s.songEarned.eq(0)).toBe(true);
    expect(s.owned).toEqual({ drums: 0, bass: 0, rhythm: 0, keys: 0, lead: 0 });
    expect(s.upgrades).toEqual([]);
    expect(s.compositionPoints.toNumber()).toBe(2);
    expect(s.songsCompleted).toBe(1);
    expect(s.song).toEqual({ index: 1, bpm: songBpm(1, 'rock'), meter: 4 });
  });
  it('통계는 남는다', () => {
    const s = completeSong(earned(1), 0);
    expect(s.totalEarned.eq(FIRST_SONG_GOAL)).toBe(true);
    expect(s.playTimeSec).toBe(99);
  });
  it('조건이 안 되면 그대로', () => {
    const s0 = earned(0.5);
    expect(completeSong(s0, 0)).toBe(s0);
  });
});
