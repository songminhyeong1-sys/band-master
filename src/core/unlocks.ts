/**
 * 해금 판정: 곡·앨범 수로 열린 기능·장르·페달 슬롯을 계산한다.
 */
import { GAME_GENRE_IDS, GENRE_RULES, type GameGenreId } from '../content/genreRules';
import { MILESTONES, type FeatureId, type Milestone } from '../content/milestones';
import type { GameState } from './state';

function reached(m: Milestone, s: GameState): boolean {
  return (m.by === 'songs' ? s.songsCompleted : s.albumsReleased) >= m.at;
}

export function unlockedFeatures(s: GameState): ReadonlySet<FeatureId> {
  const set = new Set<FeatureId>();
  for (const m of MILESTONES) if (reached(m, s)) for (const f of m.features) set.add(f);
  return set;
}

export function isUnlocked(s: GameState, f: FeatureId): boolean {
  return unlockedFeatures(s).has(f);
}

export function isGenreUnlocked(s: GameState, g: GameGenreId): boolean {
  const u = GENRE_RULES[g].unlock;
  return s.songsCompleted >= (u.songs ?? 0) && s.albumsReleased >= (u.albums ?? 0);
}

/** GAME_GENRE_IDS 순서 */
export function unlockedGenres(s: GameState): GameGenreId[] {
  return GAME_GENRE_IDS.filter((g) => isGenreUnlocked(s, g));
}

/** 열린 페달 슬롯 수(0~3) */
export function pedalSlots(s: GameState): number {
  const f = unlockedFeatures(s);
  return (['pedalSlot1', 'pedalSlot2', 'pedalSlot3'] as const).filter((k) => f.has(k)).length;
}

/** 전과 후를 비교해 새로 닿은 마일스톤(알림용) */
export function newMilestones(before: GameState, after: GameState): Milestone[] {
  return MILESTONES.filter((m) => !reached(m, before) && reached(m, after));
}
