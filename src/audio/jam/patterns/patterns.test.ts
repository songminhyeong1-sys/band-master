import { describe, expect, it } from 'vitest';
import { GENRE_IDS } from '../../../content/genres';
import { PATTERNS } from './index';

const LEVELS = [1, 2, 3, 4, 5] as const;
const len = (s: string, n: number) => expect(s.length).toBe(n);

describe('패턴 표', () => {
  it('모든 문자열 길이가 steps와 같다', () => {
    for (const g of GENRE_IDS) {
      const p = PATTERNS[g];
      for (const l of LEVELS) {
        for (const lane of Object.values(p.drums[l].lanes)) len(lane!, p.drums[l].steps);
        len(p.bass[l].line, p.bass[l].steps);
        len(p.rhythm[l].hits, p.rhythm[l].steps);
        const k = p.keys[l];
        len(k.kind === 'comp' ? k.hits : k.notes, k.steps);
        for (const c of p.lead[l].cells) {
          len(c, 8);
          expect(c).toMatch(/^[x.\-]+$/);
        }
      }
      for (const d of [p.drumFill, p.drumBreak]) for (const lane of Object.values(d.lanes)) len(lane!, d.steps);
    }
  });
  it('리드는 쉬는 마디가 절반 이상', () => {
    for (const g of GENRE_IDS) for (const l of LEVELS) {
      const s = PATTERNS[g].lead[l];
      expect(s.phraseBars / s.phraseEvery).toBeLessThanOrEqual(0.5);
    }
  });
  it('단계가 오를수록 드럼 타격이 줄지 않는다', () => {
    for (const g of GENRE_IDS) {
      const hits = LEVELS.map((l) => Object.values(PATTERNS[g].drums[l].lanes).join('').replace(/\./g, '').length);
      for (let i = 1; i < hits.length; i++) expect(hits[i]).toBeGreaterThanOrEqual(hits[i - 1]);
    }
  });
});
