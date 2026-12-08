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
  it('펑크는 펑크 진행표에서 펑크 숙련도로 고르고, seed는 펑크 기준', () => {
    const s = { ...initialState(), genre: 'funk' as const };
    const spec = jamSpec(s);
    expect(spec.genre).toBe('funk');
    // 곡 0: funk 숙련도 0이면 funk-minor-vamp(tier 0), 6이면 funk-two(tier 1, 숙련도 0에선 못 나옴)
    expect(spec.progression.id).toBe('funk-minor-vamp');
    expect(spec.progression.tier).toBe(0);
    const hi = { ...s, mastery: { ...s.mastery, funk: 6 } };
    expect(jamSpec(hi).progression.id).toBe('funk-two');
    expect(jamSpec(hi).progression.tier).toBe(1);
    // 숙련도 6이면 여러 곡 중 tier 6 펑크 진행도 나온다
    const tiers = new Set<number>();
    for (let i = 0; i < 60; i++) tiers.add(jamSpec({ ...hi, song: { ...hi.song, index: i } }).progression.tier);
    expect(tiers.has(6)).toBe(true);
    // rock 숙련도는 funk 곡의 진행에 영향을 주지 않는다
    expect(jamSpec({ ...s, mastery: { ...s.mastery, rock: 6 } }).progression.id).toBe(spec.progression.id);
    expect(spec.seed).not.toBe(jamSpec({ ...initialState(), genre: 'rock' }).seed);
  });
  it('메탈·재즈도 자기 장르 음악', () => {
    for (const g of ['metal', 'jazz'] as const) {
      const spec = jamSpec({ ...initialState(), genre: g });
      expect(spec.genre).toBe(g);
      expect(spec.progression.id.startsWith(`${g}-`)).toBe(true);
      expect(spec.progression.tier).toBe(0);
    }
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
