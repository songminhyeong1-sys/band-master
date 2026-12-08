import { describe, expect, it } from 'vitest';
import { hashSeed, mulberry32 } from './rng';

describe('rng', () => {
  it('같은 seed는 같은 수열', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('0 이상 1 미만', () => {
    const r = mulberry32(1);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('hashSeed는 결정적이고 입력이 다르면 대개 다르다', () => {
    expect(hashSeed(3, 'rock')).toBe(hashSeed(3, 'rock'));
    expect(hashSeed(3, 'rock')).not.toBe(hashSeed(4, 'rock'));
    expect(hashSeed(3, 'rock')).not.toBe(hashSeed(3, 'blues'));
    expect(Number.isInteger(hashSeed('x'))).toBe(true);
    expect(hashSeed('x')).toBeGreaterThanOrEqual(0);
  });
  it('hashSeed는 인자 경계를 구분한다', () => {
    expect(hashSeed('a', 'b')).not.toBe(hashSeed('asb'));
    expect(hashSeed('a', 'b')).not.toBe(hashSeed('ab'));
    expect(hashSeed('a', 'b')).not.toBe(hashSeed('asb')); // 구분 문자를 흉내 낸 입력
  });
});
