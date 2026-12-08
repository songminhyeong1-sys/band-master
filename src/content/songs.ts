/**
 * 곡(프레스티지 1층) 관련 숫자.
 */
import { GENRES, type GenreId } from './genres';

/** 첫 곡을 완성하려면 이번 곡에서 벌어야 하는 음표. 계획 1에서 첫 곡 시뮬레이터로 맞춘 값(약 86분) */
export const FIRST_SONG_GOAL = 1e10;

/** 정박 판정 창(±ms) 기본값 */
export const BASE_BEAT_WINDOW_MS = 80;

/** 곡 번호와 장르로 정해지는 템포(같으면 늘 같다). 그 장르 GENRES[genre].bpm 범위 안: min + (번호×7) % (max−min+1) */
export function songBpm(index: number, genre: GenreId): number {
  const [min, max] = GENRES[genre].bpm;
  return min + ((index * 7) % (max - min + 1));
}
