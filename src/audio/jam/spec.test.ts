import { describe, expect, it } from 'vitest';
import { INSTRUMENT_IDS } from '../../content/instruments';
import { songMusicOf } from '../../core/song';
import { initialState } from '../../core/state';
import { jamSpec } from './spec';

describe('jamSpec', () => {
  it('초기 상태: 모든 악기 0단계, 락, 4박', () => {
    const spec = jamSpec(initialState());
    for (const id of INSTRUMENT_IDS) expect(spec.levels[id]).toBe(0);
    expect(spec.genre).toBe('rock');
    expect(spec.meter).toBe(4);
  });
  it('override로 블루스', () => {
    expect(jamSpec(initialState(), { genre: 'blues' }).genre).toBe('blues');
  });
  it('드럼 25대 → 3단계', () => {
    const s = initialState();
    expect(jamSpec({ ...s, owned: { ...s.owned, drums: 25 } }).levels.drums).toBe(3);
  });
  it('곡이 다르면 seed가 다르다', () => {
    const s = initialState();
    expect(jamSpec({ ...s, song: { ...s.song, index: 1 } }).seed).not.toBe(jamSpec(s).seed);
  });
  it('상태의 장르를 따른다: 블루스', () => {
    expect(jamSpec({ ...initialState(), genre: 'blues' }).genre).toBe('blues');
  });
  it('음악이 없는 장르(funk)는 락 소리, 숙련도는 funk 값, seed는 락 기준', () => {
    const s = { ...initialState(), genre: 'funk' as const };
    const spec = jamSpec(s);
    expect(spec.genre).toBe('rock');
    // 곡 0: funk 숙련도 0이면 rock-pop, 6이면 rock-aeolian(락 진행표에서 funk 숙련도로 고른다)
    expect(spec.progression.id).toBe('rock-pop');
    const hi = { ...s, mastery: { ...s.mastery, funk: 6 } };
    expect(jamSpec(hi).progression.id).toBe('rock-aeolian');
    // rock 숙련도는 funk 곡의 진행에 영향을 주지 않는다
    expect(jamSpec({ ...s, mastery: { ...s.mastery, rock: 6 } }).progression.id).toBe('rock-pop');
    expect(spec.seed).toBe(jamSpec({ ...initialState(), genre: 'rock' }).seed);
  });
  it('blues + 숙련도 6이면 tier 6 진행이 나올 수 있다', () => {
    const base = { ...initialState(), genre: 'blues' as const };
    const tiers = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const s = { ...base, song: { ...base.song, index: i }, mastery: { ...base.mastery, blues: 6 } };
      tiers.add(jamSpec(s).progression.tier);
    }
    expect(tiers.has(6)).toBe(true);
  });
  it('곡 기록과 같은 키·진행(songMusicOf)', () => {
    const s = { ...initialState(), genre: 'blues' as const, mastery: { ...initialState().mastery, blues: 3 } };
    const m = songMusicOf(s);
    expect(jamSpec(s)).toMatchObject({ keyPc: m.keyPc, progression: m.progression });
  });
  it('override가 다른 장르면 그 장르로 다시 계산한다', () => {
    const s = { ...initialState(), mastery: { ...initialState().mastery, blues: 6 } };
    const spec = jamSpec(s, { genre: 'blues' });
    expect(spec.genre).toBe('blues');
    expect(spec.seed).not.toBe(jamSpec(s).seed);
  });
});
