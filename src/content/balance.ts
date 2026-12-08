/** 진행 숫자(첫 값). 계획 4의 시뮬레이터로 조정한다. */

/** 곡 목표 = FIRST_SONG_GOAL × SONG_GOAL_GROWTH^(이번 앨범 곡 수) × ALBUM_GOAL_GROWTH^(발매 앨범 수) × 장르 goalMult */
export const SONG_GOAL_GROWTH = 2;
export const ALBUM_GOAL_GROWTH = 10;
export const ALBUM_SONGS_REQUIRED = 10;
export const FANS_GENRE_BONUS = 0.2;
export const HISTORY_MAX = 500;
/** 매니저가 한 tick에 사는 최대 개수 */
export const MANAGER_MAX_BUYS_PER_TICK = 200;
export const LOOPER_BASE_EFF = 0.5;
/** 기본 오프라인 한도(초). 작곡 트리의 offlineCapHours는 이 값의 배수 */
export const BASE_OFFLINE_CAP_SEC = 3600;
