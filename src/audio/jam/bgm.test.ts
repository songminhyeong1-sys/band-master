import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/rng';
import { applyBgm, swingBeat, VEL_CAP } from './bgm';
import type { NoteEvent } from './types';

const ev = (p: Partial<NoteEvent>): NoteEvent => ({ part: 'keys', beat: 0, dur: 1, midi: 60, vel: 0.5, drum: false, ...p });

describe('swingBeat', () => {
  it('뒤 8분음표만 늦춘다', () => {
    expect(swingBeat(0.5, 1 / 3)).toBeCloseTo(0.6667, 3);
    expect(swingBeat(1.5, 1 / 3)).toBeCloseTo(1.6667, 3);
    expect(swingBeat(1, 1 / 3)).toBe(1);
    expect(swingBeat(0.25, 1 / 3)).toBe(0.25);
    expect(swingBeat(0.5, 0)).toBe(0.5);
  });
});

describe('applyBgm', () => {
  it('세기 상한', () => {
    const out = applyBgm([ev({ part: 'lead', vel: 1 }), ev({ part: 'drums', vel: 1, midi: 36, drum: true })], 0, mulberry32(1));
    expect(out[0].vel).toBeLessThanOrEqual(VEL_CAP.lead);
    expect(out[1].vel).toBeLessThanOrEqual(VEL_CAP.drums);
  });
  it('심벌은 더 작게', () => {
    for (let s = 1; s < 30; s++) {
      const [kick, hat] = applyBgm([ev({ part: 'drums', vel: 0.9, midi: 36, drum: true }), ev({ part: 'drums', vel: 0.9, midi: 42, drum: true })], 0, mulberry32(s));
      expect(hat.vel).toBeLessThan(kick.vel);
    }
  });
  it('타이밍 흔들기는 ±6ms 안', () => {
    for (let s = 1; s < 30; s++) for (const t of applyBgm([ev({})], 0, mulberry32(s))) expect(Math.abs(t.offsetSec)).toBeLessThanOrEqual(0.006 + 1e-9);
  });
  it('리듬기타는 낮은 음부터 스트럼', () => {
    const out = applyBgm([64, 52, 59].map((m) => ev({ part: 'rhythm', midi: m })), 0, mulberry32(3));
    const byMidi = [...out].sort((a, b) => a.midi - b.midi);
    expect(byMidi[1].offsetSec - byMidi[0].offsetSec).toBeCloseTo(0.012, 6);
    expect(byMidi[2].offsetSec - byMidi[0].offsetSec).toBeCloseTo(0.024, 6);
  });
});
