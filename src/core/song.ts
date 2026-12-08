/**
 * 곡 완성(프레스티지 1층): 목표, 작곡 포인트, 초기화.
 * 계획 3에서 장르 배율·작곡 트리가 붙는다.
 */
import { FIRST_SONG_GOAL, songBpm } from '../content/songs';
import { D, Decimal } from './num';
import { emptyOwned, initialPad, type GameState } from './state';

export function songGoal(): Decimal {
  return D(FIRST_SONG_GOAL);
}

export function canCompleteSong(s: GameState): boolean {
  return s.songEarned.gte(songGoal());
}

/** floor(√(이번 곡 번 음표 / 목표)), 최소 1 */
export function songPoints(s: GameState): Decimal {
  return Decimal.max(1, s.songEarned.div(songGoal()).sqrt().floor());
}

export function completeSong(s: GameState): GameState {
  if (!canCompleteSong(s)) return s;
  const index = s.song.index + 1;
  return {
    ...s,
    notes: D(0),
    songEarned: D(0),
    owned: emptyOwned(),
    upgrades: [],
    pad: initialPad(),
    compositionPoints: s.compositionPoints.add(songPoints(s)),
    songsCompleted: s.songsCompleted + 1,
    song: { index, bpm: songBpm(index), meter: 4 },
  };
}
