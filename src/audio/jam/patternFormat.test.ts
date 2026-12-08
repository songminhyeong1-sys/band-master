import { describe, expect, it } from 'vitest';
import { parseNumeral } from '../../music/chord';
import { arpEvents, bassEvents, compEvents, drumEvents, voice } from './patternFormat';
import { levelOf } from './types';

const E = parseNumeral('I', 4); // E
const A7 = parseNumeral('IV7', 4); // A7
const at = (c = E) => () => c;

describe('levelOf', () => {
  it.each([[0, 0], [1, 1], [9, 1], [10, 2], [25, 3], [50, 4], [99, 4], [100, 5], [500, 5]])('%s대 → %s', (n, l) => {
    expect(levelOf(n)).toBe(l);
  });
});

describe('drumEvents', () => {
  it('16칸 킥·스네어', () => {
    const ev = drumEvents({ steps: 16, lanes: { kick: 'X.......x.......', snare: '....X.......o...' } }, 4);
    expect(ev.map((e) => [e.midi, e.beat, e.vel])).toEqual([
      [36, 0, 0.9],
      [36, 2, 0.7],
      [38, 1, 0.9],
      [38, 3, 0.4],
    ]);
    expect(ev.every((e) => e.drum && e.part === 'drums' && e.dur === 0.25)).toBe(true);
  });
  it('길이가 다르면 Error', () => {
    expect(() => drumEvents({ steps: 16, lanes: { kick: 'X...' } }, 4)).toThrow();
  });
});

describe('bassEvents', () => {
  it('근음 늘이기와 접근음', () => {
    const ev = bassEvents({ steps: 8, line: 'R-5-8-.A', register: 40 }, at(), 9, 4);
    expect(ev.map((e) => [e.midi, e.beat, e.dur])).toEqual([
      [40, 0, 1],
      [47, 1, 1],
      [52, 2, 1],
      [44, 3.5, 0.5], // A(9)의 register 40에 가장 가까운 음 45(33은 7 차이) - 1
    ]);
  });
  it('7은 코드의 7음', () => {
    const ev = bassEvents({ steps: 4, line: 'R357', register: 45 }, at(A7), 9, 4);
    expect(ev.map((e) => e.midi)).toEqual([45, 49, 52, 55]);
  });
});

describe('voice', () => {
  it('power / triad / seventh / shell', () => {
    expect(voice(E, 'power', 40)).toEqual([40, 47, 52]);
    expect(voice(E, 'triad', 52)).toEqual([52, 56, 59]);
    expect(voice(A7, 'seventh', 57)).toEqual([57, 61, 64, 67]);
    expect(voice(A7, 'shell', 57)).toEqual([57, 61, 67]);
    expect(voice(E, 'seventh', 52)).toEqual([52, 56, 59, 64]);
  });
});

describe('compEvents / arpEvents', () => {
  it('코드를 한꺼번에', () => {
    const ev = compEvents({ kind: 'comp', steps: 4, hits: 'X-x.', voicing: 'triad', register: 52 }, 'rhythm', at(), 4);
    expect(ev.filter((e) => e.beat === 0).map((e) => e.midi)).toEqual([52, 56, 59]);
    expect(ev.filter((e) => e.beat === 0).every((e) => e.dur === 2 && e.vel === 0.75)).toBe(true);
    expect(ev.filter((e) => e.beat === 2).every((e) => e.vel === 0.5)).toBe(true);
    expect(ev.some((e) => e.beat === 3)).toBe(false);
  });
  it('아르페지오, 넘치면 옥타브 위', () => {
    const ev = arpEvents({ kind: 'arp', steps: 4, notes: '1245', register: 52 }, 'keys', at(), 4);
    expect(ev.map((e) => e.midi)).toEqual([52, 56, 64, 76]);
  });
  it('마디 안에서 코드가 바뀌면 그 자리 코드', () => {
    const chordAt = (b: number) => (b < 2 ? E : A7);
    const ev = compEvents({ kind: 'comp', steps: 2, hits: 'XX', voicing: 'power', register: 40 }, 'rhythm', chordAt, 4);
    expect(ev.filter((e) => e.beat === 2).map((e) => e.midi)[0]).toBe(45); // A: 40에 가장 가까운 A는 45
  });
});
