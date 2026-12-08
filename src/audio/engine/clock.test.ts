import { describe, expect, it } from 'vitest';
import { barStartMs, ctxTimeFor, readAnchor } from './clock';

describe('clock', () => {
  it('getOutputTimestamp가 있으면 그 짝을 쓴다', () => {
    const a = readAnchor({ currentTime: 10, getOutputTimestamp: () => ({ contextTime: 9.9, performanceTime: 5000 }) }, 5100);
    expect(a).toEqual({ ctxTime: 9.9, perfMs: 5000, latencySec: 0 });
    expect(ctxTimeFor(6000, a)).toBeCloseTo(10.9);
  });
  it('없으면 currentTime과 지연', () => {
    const a = readAnchor({ currentTime: 10, outputLatency: 0.04 }, 5000);
    expect(ctxTimeFor(5500, a)).toBeCloseTo(10.46);
  });
  it('performanceTime이 0이면(아직 출력 전) 대체 경로', () => {
    const a = readAnchor({ currentTime: 2, baseLatency: 0.01, getOutputTimestamp: () => ({ contextTime: 0, performanceTime: 0 }) }, 100);
    expect(a.latencySec).toBe(0.01);
  });
  it('마디 시작', () => {
    expect(barStartMs(1000, 120, 4, 3)).toBe(1000 + 3 * 2000);
  });
});
