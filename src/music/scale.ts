/**
 * 스케일 정의와 음역 안 스케일 음 찾기.
 */
export type ScaleId = 'major' | 'minor' | 'majorPent' | 'minorPent' | 'blues' | 'dorian' | 'mixolydian';

export const SCALES: Record<ScaleId, readonly number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  majorPent: [0, 2, 4, 7, 9],
  minorPent: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
};

/** lo~hi(포함) 안의 스케일 음(MIDI), 오름차순 */
export function scaleMidis(rootPc: number, scale: ScaleId, lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let m = lo; m <= hi; m++) {
    const degree = (((m - rootPc) % 12) + 12) % 12;
    if (SCALES[scale].includes(degree)) out.push(m);
  }
  return out;
}
