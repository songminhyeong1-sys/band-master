import { describe, expect, it } from 'vitest';
import { nameOf, nearestMidi, pcOf } from './pitch';

describe('pitch', () => {
  it('이름 ↔ 피치 클래스', () => {
    expect(pcOf('C')).toBe(0);
    expect(pcOf('Db')).toBe(1);
    expect(pcOf('C#')).toBe(1);
    expect(pcOf('Bb')).toBe(10);
    expect(nameOf(13)).toBe('C#');
    expect(nameOf(-2)).toBe('Bb');
    expect(() => pcOf('H')).toThrow();
    expect(() => pcOf('constructor')).toThrow();
    expect(() => pcOf('toString')).toThrow();
  });
  it('가장 가까운 MIDI, 같으면 낮은 쪽', () => {
    expect(nearestMidi(4, 40)).toBe(40);
    expect(nearestMidi(9, 40)).toBe(45); // 33(7) vs 45(5)
    expect(nearestMidi(10, 40)).toBe(34);
  });
});
