import { describe, expect, it } from 'vitest';
import { formatDuration } from './format';

describe('formatDuration', () => {
  it.each([
    [0, '0초'],
    [45.7, '45초'],
    [60, '1분'],
    [125, '2분'],
    [3600, '1시간'],
    [3900, '1시간 5분'],
    [90000, '25시간'],
  ])('%s초 → %s', (sec, out) => {
    expect(formatDuration(sec)).toBe(out);
  });
});
