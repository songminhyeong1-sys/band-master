import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/rng';
import { parseNumeral } from '../../music/chord';
import { scaleMidis } from '../../music/scale';
import { leadBar } from './lead';
import { PATTERNS } from './patterns';

const style = PATTERNS.rock.lead[3];
const scale = scaleMidis(4, 'majorPent', style.register[0], style.register[1]);
const E = parseNumeral('I', 4);
const ctx = (bar: number, seed = 1) => ({ style, scaleMidis: scale, chordAt: () => E, meter: 4, barInSection: bar, rand: mulberry32(seed) });

describe('leadBar', () => {
  it('프레이즈 밖은 쉰다', () => {
    expect(leadBar(ctx(2))).toEqual([]); // phraseEvery 4, phraseBars 2 → 2,3 마디는 쉼
  });
  it('음은 스케일 안, 음역 안, 마디 안', () => {
    for (let seed = 1; seed < 50; seed++) for (const e of leadBar(ctx(0, seed))) {
      expect(scale).toContain(e.midi);
      expect(e.beat).toBeGreaterThanOrEqual(0);
      expect(e.beat + e.dur).toBeLessThanOrEqual(4 + 1e-9);
      expect(e.vel).toBeGreaterThanOrEqual(0.6);
      expect(e.vel).toBeLessThanOrEqual(0.72);
    }
  });
  it('정박 음과 프레이즈 끝 음은 코드 구성음', () => {
    const chordPcs = new Set(E.tones.map((t) => (E.root + t) % 12));
    for (let seed = 1; seed < 50; seed++) {
      const ev = leadBar(ctx(1, seed)); // 프레이즈 마지막 마디
      for (const e of ev) if (e.beat === 0 || e.beat === 2) expect(chordPcs.has(e.midi % 12)).toBe(true);
      if (ev.length) {
        const last = ev[ev.length - 1];
        expect(chordPcs.has(last.midi % 12)).toBe(true);
        expect(last.beat + last.dur).toBeCloseTo(4);
      }
    }
  });
  it('같은 입력이면 같은 결과', () => {
    expect(leadBar(ctx(0, 9))).toEqual(leadBar(ctx(0, 9)));
  });
});
