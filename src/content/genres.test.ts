import { describe, expect, it } from 'vitest';
import { parseNumeral } from '../music/chord';
import { pcOf } from '../music/pitch';
import { GENRES, GENRE_IDS, songMusic } from './genres';

describe('장르 데이터', () => {
  it('모든 진행의 모든 코드가 해석된다', () => {
    for (const g of GENRE_IDS) for (const p of GENRES[g].progressions) for (const bar of p.bars) {
      expect(bar.length === 1 || bar.length === 2).toBe(true);
      for (const n of bar) expect(() => parseNumeral(n, 0)).not.toThrow();
    }
  });
  it('형식 길이는 진행 길이의 배수', () => {
    for (const g of GENRE_IDS) {
      const total = GENRES[g].form.reduce((a, s) => a + s.bars, 0);
      for (const p of GENRES[g].progressions) expect(total % p.bars.length).toBe(0);
    }
  });
  it('키 이름이 올바르다', () => {
    for (const g of GENRE_IDS) for (const k of GENRES[g].keys) expect(() => pcOf(k)).not.toThrow();
  });
  it('tier 0 진행이 장르마다 있다', () => {
    for (const g of GENRE_IDS) expect(GENRES[g].progressions.some((p) => p.tier === 0)).toBe(true);
  });
  it('블루스 진행은 12마디', () => {
    for (const p of GENRES.blues.progressions) expect(p.bars.length).toBe(12);
  });
});

describe('songMusic', () => {
  it('결정적', () => {
    expect(songMusic(5, 'rock', 0)).toEqual(songMusic(5, 'rock', 0));
  });
  it('숙련도 0이면 tier 0 진행만', () => {
    for (let i = 0; i < 50; i++) expect(songMusic(i, 'rock', 0).progression.tier).toBe(0);
  });
  it('숙련도가 높으면 높은 tier도 나온다', () => {
    const tiers = new Set(Array.from({ length: 200 }, (_, i) => songMusic(i, 'blues', 6).progression.tier));
    expect(tiers.has(6)).toBe(true);
  });
  it('키는 장르 키 목록 안', () => {
    const allowed = GENRES.rock.keys.map(pcOf);
    for (let i = 0; i < 50; i++) expect(allowed).toContain(songMusic(i, 'rock', 0).keyPc);
  });
  it('songMusic은 음수 숙련도도 0으로 취급한다', () => {
    const m = songMusic(0, 'rock', -1);
    expect(m.progression).toBeDefined();
    expect(m.progression.tier).toBe(0);
  });
});
