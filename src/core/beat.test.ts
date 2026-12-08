import { describe, expect, it } from 'vitest';
import { beatInBar, beatMs, nearestBeat, slotIndex } from './beat';

describe('박자 격자 (120 BPM, 기준점 0)', () => {
  it('한 박 = 500ms', () => {
    expect(beatMs(120)).toBe(500);
  });
  it('가장 가까운 박과 차이', () => {
    const a = nearestBeat(1010, 0, 120);
    expect(a.beat).toBe(2);
    expect(a.offsetMs).toBeCloseTo(10);
    const b = nearestBeat(1260, 0, 120);
    expect(b.beat).toBe(3);
    expect(b.offsetMs).toBeCloseTo(-240);
  });
  it('16분음표 칸 번호', () => {
    expect(slotIndex(1010, 0, 120)).toBe(8);
    expect(slotIndex(-60, 0, 120)).toBe(-1);
  });
  it('마디 안 박 위치 0~3', () => {
    expect(beatInBar(0, 0, 120)).toBe(0);
    expect(beatInBar(1600, 0, 120)).toBe(3);
    expect(beatInBar(2100, 0, 120)).toBe(0);
    expect(beatInBar(-100, 0, 120)).toBe(3);
  });
});
