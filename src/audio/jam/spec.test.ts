import { describe, expect, it } from 'vitest';
import { INSTRUMENT_IDS } from '../../content/instruments';
import { initialState } from '../../core/state';
import { jamSpec } from './spec';

describe('jamSpec', () => {
  it('초기 상태: 모든 악기 0단계, 락, 4박', () => {
    const spec = jamSpec(initialState());
    for (const id of INSTRUMENT_IDS) expect(spec.levels[id]).toBe(0);
    expect(spec.genre).toBe('rock');
    expect(spec.meter).toBe(4);
  });
  it('override로 블루스', () => {
    expect(jamSpec(initialState(), { genre: 'blues' }).genre).toBe('blues');
  });
  it('드럼 25대 → 3단계', () => {
    const s = initialState();
    expect(jamSpec({ ...s, owned: { ...s.owned, drums: 25 } }).levels.drums).toBe(3);
  });
  it('곡이 다르면 seed가 다르다', () => {
    const s = initialState();
    expect(jamSpec({ ...s, song: { ...s.song, index: 1 } }).seed).not.toBe(jamSpec(s).seed);
  });
});
