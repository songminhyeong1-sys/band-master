import { describe, expect, it } from 'vitest';
import { GENRE_IDS } from '../../../content/genres';
import { PATTERNS } from './index';
import { ROCK_PATTERNS } from './rock';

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
  it('락 키보드(오르간)는 모든 단계가 화음 컴핑이다(아르페지오 없음, 결정 57)', () => {
    for (const l of LEVELS) expect(ROCK_PATTERNS.keys[l].kind).toBe('comp');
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

describe('펑크·메탈·재즈 패턴', () => {
  const hitsOf = (lanes: Record<string, string | undefined>) => Object.values(lanes).join('').replace(/\./g, '').length;
  it('각자 표가 있다(락 표를 빌리지 않음)', () => {
    for (const g of ['funk', 'metal', 'jazz'] as const) expect(PATTERNS[g]).not.toBe(ROCK_PATTERNS);
  });
  it('펑크: 16칸, 리듬기타 upper(60), 베이스 40, 리드 [64, 86]', () => {
    const p = PATTERNS.funk;
    for (const l of LEVELS) {
      expect(p.drums[l].steps).toBe(16);
      expect(p.rhythm[l]).toMatchObject({ steps: 16, voicing: 'upper', register: 60 });
      expect(p.bass[l].register).toBe(40);
      expect(p.lead[l]).toMatchObject({ register: [64, 86], maxStep: 2 });
    }
    expect(p.bass[5].line).toBe('R.8R..7.R.5.8.R.');
    expect(p.keys[4]).toMatchObject({ kind: 'arp', notes: '1.3.2.4.1.3.2.4.' });
  });
  it('메탈: 리듬기타 power(40), 베이스 28, 드럼 단계 5 = 26타, 리드 [64, 88]', () => {
    const p = PATTERNS.metal;
    for (const l of LEVELS) {
      expect(p.rhythm[l]).toMatchObject({ steps: 16, voicing: 'power', register: 40 });
      expect(p.bass[l].register).toBe(28);
      expect(p.keys[l]).toMatchObject({ kind: 'comp', voicing: 'triad', register: 60 });
      expect(p.lead[l]).toMatchObject({ register: [64, 88], maxStep: 2 });
    }
    expect(hitsOf(p.drums[5].lanes)).toBe(26);
    expect(hitsOf(p.drums[4].lanes)).toBe(16); // 계획 글의 17은 셈 착오: 킥 6 + 스네어 2 + 하이햇 8
  });
  it('재즈: 8칸, 리듬기타 shell(52), 리드 [62, 84]', () => {
    const p = PATTERNS.jazz;
    for (const l of LEVELS) {
      expect(p.drums[l].steps).toBe(8);
      expect(p.bass[l].steps).toBe(8);
      expect(p.rhythm[l]).toMatchObject({ steps: 8, voicing: 'shell', register: 52 });
      expect(p.keys[l].steps).toBe(8);
      expect(p.lead[l]).toMatchObject({ register: [62, 84], maxStep: 2 });
    }
    expect(p.drumFill.steps).toBe(8);
    expect(p.drumBreak.steps).toBe(8);
    expect(p.bass[4].line).toBe('R-3-5-A-');
  });
  it('리드 프레이즈 설정·리듬 칸은 락과 같다', () => {
    for (const g of ['funk', 'metal', 'jazz'] as const) for (const l of LEVELS) {
      const { phraseEvery, phraseBars, cells } = PATTERNS[g].lead[l];
      const r = ROCK_PATTERNS.lead[l];
      expect({ phraseEvery, phraseBars, cells }).toEqual({ phraseEvery: r.phraseEvery, phraseBars: r.phraseBars, cells: r.cells });
    }
  });
});
