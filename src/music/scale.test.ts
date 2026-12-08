import { describe, expect, it } from 'vitest';
import { scaleMidis } from './scale';

describe('scaleMidis', () => {
  it('A 마이너 펜타토닉, 57~69', () => {
    expect(scaleMidis(9, 'minorPent', 57, 69)).toEqual([57, 60, 62, 64, 67, 69]);
  });
  it('범위 밖은 빼고 오름차순', () => {
    expect(scaleMidis(0, 'major', 61, 65)).toEqual([62, 64, 65]);
  });
});
