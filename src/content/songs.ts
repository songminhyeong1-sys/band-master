/**
 * 곡(프레스티지 1층) 관련 숫자.
 */
import { GENRES, type GenreId } from './genres';

/** 첫 곡을 완성하려면 이번 곡에서 벌어야 하는 음표. 계속 플레이 약 72분(1e10이면 86분인데 마지막 업그레이드 뒤 27분 동안 악기만 사서 줄임, 결정 60) */
export const FIRST_SONG_GOAL = 5e9;

/** 정박 판정 창(±ms) 기본값 */
export const BASE_BEAT_WINDOW_MS = 80;

/** 곡 번호와 장르로 정해지는 템포(같으면 늘 같다). 그 장르 GENRES[genre].bpm 범위 안: min + (번호×7) % (max−min+1) */
export function songBpm(index: number, genre: GenreId): number {
  const [min, max] = GENRES[genre].bpm;
  return min + ((index * 7) % (max - min + 1));
}
