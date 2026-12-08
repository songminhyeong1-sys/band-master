/**
 * 로마 숫자 → 코드(근음·구성음·이름). 대문자 = 장, 소문자 = 단.
 */
import { nameOf } from './pitch';

export interface Chord {
  root: number;
  /** 근음에서 반음 거리, 오름차순, 0 포함 */
  tones: readonly number[];
  symbol: string;
  numeral: string;
}

const DEGREE_SEMITONES: Record<string, number> = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };

const NUMERAL_RE = /^(b|#)?(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$/;

interface Quality { tones: readonly number[]; tail: string }

/** 접미사 → [대문자, 소문자] (없으면 null) */
const QUALITIES: Record<string, [Quality | null, Quality | null]> = {
  '': [{ tones: [0, 4, 7], tail: '' }, { tones: [0, 3, 7], tail: 'm' }],
  '7': [{ tones: [0, 4, 7, 10], tail: '7' }, { tones: [0, 3, 7, 10], tail: 'm7' }],
  maj7: [{ tones: [0, 4, 7, 11], tail: 'maj7' }, null],
  '9': [{ tones: [0, 4, 7, 10, 14], tail: '9' }, { tones: [0, 3, 7, 10, 14], tail: 'm9' }],
  '6': [{ tones: [0, 4, 7, 9], tail: '6' }, { tones: [0, 3, 7, 9], tail: 'm6' }],
  '5': [{ tones: [0, 7], tail: '5' }, { tones: [0, 7], tail: '5' }],
  sus4: [{ tones: [0, 5, 7], tail: 'sus4' }, { tones: [0, 5, 7], tail: 'sus4' }],
  '°': [null, { tones: [0, 3, 6], tail: 'dim' }],
  '°7': [null, { tones: [0, 3, 6, 9], tail: 'dim7' }],
  'ø7': [null, { tones: [0, 3, 6, 10], tail: 'm7b5' }],
};

export function parseNumeral(numeral: string, keyPc: number): Chord {
  const m = NUMERAL_RE.exec(numeral);
  if (!m) throw new Error(`모르는 코드 표기: ${numeral}`);
  const [, accidental, degree, suffix] = m;
  const isMajor = degree === degree.toUpperCase();
  const quality = Object.prototype.hasOwnProperty.call(QUALITIES, suffix) ? QUALITIES[suffix][isMajor ? 0 : 1] : null;
  if (!quality) throw new Error(`모르는 코드 표기: ${numeral}`);
  const shift = accidental === 'b' ? -1 : accidental === '#' ? 1 : 0;
  const root = (((keyPc + DEGREE_SEMITONES[degree.toUpperCase()] + shift) % 12) + 12) % 12;
  // tones는 복사해서 준다(공유 표를 호출자가 망가뜨리지 못하게)
  return { root, tones: [...quality.tones], symbol: nameOf(root) + quality.tail, numeral };
}
