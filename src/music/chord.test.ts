import { describe, expect, it } from 'vitest';
import { parseNumeral } from './chord';

describe('parseNumeral (E 장조 = 4)', () => {
  it.each([
    ['I', 4, [0, 4, 7], 'E'],
    ['vi', 1, [0, 3, 7], 'C#m'],
    ['V7', 11, [0, 4, 7, 10], 'B7'],
    ['bVII', 2, [0, 4, 7], 'D'],
    ['ii7', 6, [0, 3, 7, 10], 'F#m7'],
    ['#iv°7', 10, [0, 3, 6, 9], 'Bbdim7'],
    ['iiø7', 6, [0, 3, 6, 10], 'F#m7b5'],
    ['Imaj7', 4, [0, 4, 7, 11], 'Emaj7'],
    ['I5', 4, [0, 7], 'E5'],
    ['bVI', 0, [0, 4, 7], 'C'],
    ['iv', 9, [0, 3, 7], 'Am'],
  ])('%s', (numeral, root, tones, symbol) => {
    const c = parseNumeral(numeral, 4);
    expect(c.root).toBe(root);
    expect(c.tones).toEqual(tones);
    expect(c.symbol).toBe(symbol);
    expect(c.numeral).toBe(numeral);
  });
  it('모르는 것은 Error', () => {
    expect(() => parseNumeral('X', 4)).toThrow();
    expect(() => parseNumeral('I°', 4)).toThrow();
    expect(() => parseNumeral('V13b9', 4)).toThrow();
  });
});

describe('parseNumeral 불변성', () => {
  it('결과의 tones를 바꿔도 이후 코드는 영향받지 않는다', () => {
    const a = parseNumeral('I', 0);
    try { (a.tones as number[])[1] = 99; } catch { /* 동결된 경우 무시 */ }
    expect(parseNumeral('I', 0).tones).toEqual([0, 4, 7]);
  });
});
