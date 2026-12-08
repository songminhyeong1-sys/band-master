/**
 * 곡(프레스티지 1층) 관련 숫자.
 */

/** 첫 곡을 완성하려면 이번 곡에서 벌어야 하는 음표. Task 16에서 시뮬레이터로 조정한다 */
export const FIRST_SONG_GOAL = 1e10;

/** 정박 판정 창(±ms) 기본값 */
export const BASE_BEAT_WINDOW_MS = 80;

export const ROCK_BPM_MIN = 90;
export const ROCK_BPM_MAX = 120;

/** 곡 번호마다 정해지는 템포(같은 번호면 늘 같다) */
export function songBpm(index: number): number {
  return ROCK_BPM_MIN + ((index * 7) % (ROCK_BPM_MAX - ROCK_BPM_MIN + 1));
}
