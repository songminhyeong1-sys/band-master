/**
 * 장르 → 패턴 표. 단계(1~5)는 악기 보유 수로 정해진다(levelOf).
 */
import type { GenreId } from '../../../content/genres';
import type { BassPattern, CompPattern, DrumPattern, KeysPattern } from '../patternFormat';
import { BLUES_PATTERNS } from './blues';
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
  // 임시: 다음 커밋(펑크·메탈·재즈 패턴)에서 각 장르 표로 바꾼다
  funk: ROCK_PATTERNS,
  metal: ROCK_PATTERNS,
  jazz: ROCK_PATTERNS,
};
