import { describe, expect, it } from 'vitest';
import { initialState, type GameState } from './state';
import { isGenreUnlocked, isUnlocked, newMilestones, pedalSlots, unlockedFeatures, unlockedGenres } from './unlocks';

const at = (songs: number, albums = 0): GameState => ({ ...initialState(), songsCompleted: songs, albumsReleased: albums });

describe('해금', () => {
  it('곡 0: 빈 집합, 장르 [rock]', () => {
    expect(unlockedFeatures(at(0)).size).toBe(0);
    expect(unlockedGenres(at(0))).toEqual(['rock']);
    expect(pedalSlots(at(0))).toBe(0);
  });
  it('곡 1: 선곡, [rock, blues]', () => {
    expect(isUnlocked(at(1), 'selection')).toBe(true);
    expect(unlockedGenres(at(1))).toEqual(['rock', 'blues']);
    expect(isGenreUnlocked(at(1), 'funk')).toBe(false);
  });
  it('곡 9: 매니저 리드·자동 업그레이드 포함', () => {
    const f = unlockedFeatures(at(9));
    expect(f.has('managerLead')).toBe(true);
    expect(f.has('autoUpgrades')).toBe(true);
    expect(f.has('albumTab')).toBe(false);
  });
  it('앨범 1: 펑크·슬롯 1', () => {
    expect(unlockedGenres(at(10, 1))).toEqual(['rock', 'blues', 'funk']);
    expect(pedalSlots(at(10, 1))).toBe(1);
  });
  it('앨범 3: 슬롯 3, 재즈', () => {
    expect(pedalSlots(at(10, 3))).toBe(3);
    expect(isGenreUnlocked(at(10, 3), 'jazz')).toBe(true);
    expect(isGenreUnlocked(at(10, 2), 'jazz')).toBe(false);
  });
  it('newMilestones: 곡 4 → 5는 managerRhythm 하나', () => {
    const m = newMilestones(at(4), at(5));
    expect(m).toHaveLength(1);
    expect(m[0].features).toEqual(['managerRhythm']);
    expect(newMilestones(at(5), at(5))).toEqual([]);
  });
});
