import { describe, expect, it } from 'vitest';
import { D, formatNum, isFiniteD } from './num';

describe('formatNum', () => {
  it.each([
    [0, '0'],
    [0.5, '0.5'],
    [12, '12'],
    [12.34, '12.3'],
    [999.99, '999.9'],
    [1234.7, '1,234'],
    [999999, '999,999'],
    [1e6, '1.00e6'],
    ['1.239e45', '1.23e45'],
    ['9.999e9', '9.99e9'],
  ])('%s → %s', (v, out) => {
    expect(formatNum(D(v))).toBe(out);
  });

  it('NaN·무한대는 ?', () => {
    expect(formatNum(D(NaN))).toBe('?');
    expect(formatNum(D(Infinity))).toBe('?');
  });
});

describe('isFiniteD', () => {
  it('보통 숫자는 참', () => {
    expect(isFiniteD(D(0))).toBe(true);
    expect(isFiniteD(D('1e500'))).toBe(true);
  });
  it('NaN·무한대는 거짓', () => {
    expect(isFiniteD(D(NaN))).toBe(false);
    expect(isFiniteD(D(Infinity))).toBe(false);
  });
});
