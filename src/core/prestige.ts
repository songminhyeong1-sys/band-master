/**
 * 프레스티지 층 구조. 층 = 조건·보상·초기화 범위를 가진 데이터.
 * 곡 완성(song.ts)과 앨범 발매(album.ts)가 이 구조의 층이고, v2의 월드 투어·도전 곡도 여기에 붙는다.
 */
import { BASE_START_NOTES } from '../content/balance';
import { songBpm } from '../content/songs';
import { effects } from './effects';
import { D } from './num';
import { initialLooper, initialPad, emptyOwned, type GameState } from './state';
import { isGenreUnlocked } from './unlocks';

/** run = 음표·이번 곡 번 음표·악기·업그레이드·패드·루퍼 / composition = 작곡 포인트·트리 / album = 이번 앨범 진행 */
export type ResetKey = 'run' | 'composition' | 'album';

/**
 * 초기화 범위만큼 되돌린다. 'run'은 notes를 effects(s).startNotes가 아니라 0으로 둔다
 * (시작 음표는 층의 apply가 초기화 뒤 상태로 계산해 넣는다).
 */
export function resetScope(s: GameState, keys: readonly ResetKey[]): GameState {
  let r = s;
  if (keys.includes('run')) {
    r = { ...r, notes: D(0), songEarned: D(0), owned: emptyOwned(), upgrades: [], pad: initialPad(), looper: initialLooper() };
  }
  if (keys.includes('composition')) r = { ...r, compositionPoints: D(0), tree: [] };
  if (keys.includes('album')) r = { ...r, album: { songs: 0, pointsEarned: D(0), genresUsed: [] } };
  return r;
}

export interface PrestigeLayer<R> {
  id: 'song' | 'album';
  name: string;
  can(s: GameState): boolean;
  reward(s: GameState): R;
  /** 보상 지급 + 초기화 + 층 고유 기록. 할 수 없으면 s 그대로 */
  apply(s: GameState, nowWall: number): GameState;
  resets: readonly ResetKey[];
}

/** 새 곡 시작: 번호 +1, 장르(다음 곡 장르가 열려 있으면 그것, 아니면 락), 템포, 시작 음표(트리 값과 BASE_START_NOTES 중 큰 쪽) */
export function startNewSong(s: GameState): GameState {
  const index = s.song.index + 1;
  const genre = isGenreUnlocked(s, s.nextGenre) ? s.nextGenre : 'rock';
  const next: GameState = { ...s, genre, song: { index, bpm: songBpm(index, genre), meter: 4 } };
  return { ...next, notes: D(Math.max(BASE_START_NOTES, effects(next).startNotes)) };
}
