/**
 * 장르 → 패턴 표. 단계(1~5)는 악기 보유 수로 정해진다(levelOf).
 */
import type { GenreId } from '../../../content/genres';
import type { BassPattern, CompPattern, DrumPattern, KeysPattern } from '../patternFormat';
import { BLUES_PATTERNS } from './blues';
import { FUNK_PATTERNS } from './funk';
import { JAZZ_PATTERNS } from './jazz';
import { METAL_PATTERNS } from './metal';
import { ROCK_PATTERNS } from './rock';

export type LevelTable<T> = Record<1 | 2 | 3 | 4 | 5, T>;

export interface LeadStyle {
  register: readonly [number, number];
  /** 한 마디 리듬 칸(8칸, 'x' 음 · '-' 늘이기 · '.' 쉼) 후보 */
  cells: readonly string[];
  /** 이 마디 수마다 프레이즈 시작 */
  phraseEvery: number;
  /** 프레이즈 길이(마디) */
  phraseBars: number;
  /** 한 번에 움직이는 최대 스케일 칸 */
  maxStep: number;
}

export interface GenrePatterns {
  drums: LevelTable<DrumPattern>;
  drumFill: DrumPattern;
  drumBreak: DrumPattern;
  bass: LevelTable<BassPattern>;
  rhythm: LevelTable<CompPattern>;
  keys: LevelTable<KeysPattern>;
  lead: LevelTable<LeadStyle>;
}

export const PATTERNS: Record<GenreId, GenrePatterns> = {
  rock: ROCK_PATTERNS,
  blues: BLUES_PATTERNS,
  funk: FUNK_PATTERNS,
  metal: METAL_PATTERNS,
  jazz: JAZZ_PATTERNS,
};
