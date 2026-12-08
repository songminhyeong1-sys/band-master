/** 진행 숫자. 계획 4에서 확인형 시뮬레이터(`npm run sim:week`)로 맞춘 값(결정 기록 44~52). */

/** 곡 목표 = FIRST_SONG_GOAL × SONG_GOAL_GROWTH^(이번 앨범 곡 수) × ALBUM_GOAL_GROWTH^(발매 앨범 수) × 장르 goalMult */
export const SONG_GOAL_GROWTH = 1.2;
export const ALBUM_GOAL_GROWTH = 1.5;
export const ALBUM_SONGS_REQUIRED = 10;
export const FANS_GENRE_BONUS = 0.2;
export const HISTORY_MAX = 500;
/** 매니저가 한 tick에 사는 최대 개수 */
export const MANAGER_MAX_BUYS_PER_TICK = 200;
export const LOOPER_BASE_EFF = 0.5;
/** 기본 오프라인 한도(초). 작곡 트리의 offlineCapHours는 이 값의 배수 */
export const BASE_OFFLINE_CAP_SEC = 3600;
/**
 * 곡 완성·앨범 발매로 시작하는 곡의 최소 시작 음표(트리의 startNotes와 큰 쪽).
 * 가장 싼 악기(드럼 15 ♪)를 살 수 있어야 트리가 빈 채 자동 곡 완성해도 매니저가 다시 굴린다. 첫 곡에는 쓰지 않는다.
 */
export const BASE_START_NOTES = 20;
