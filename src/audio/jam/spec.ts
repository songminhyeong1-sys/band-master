/**
 * 잼 구성(JamSpec): 게임 상태에서 장르·키·진행·악기 단계를 뽑아 한 곳에 모은다.
 */
import { GENRES, songMusic, type GenreId, type ProgressionDef } from '../../content/genres';
import { INSTRUMENT_IDS, type InstrumentId } from '../../content/instruments';
import type { GameState } from '../../core/state';
import { hashSeed } from '../../core/rng';
import { levelOf, type Level } from './types';

export interface JamSpec {
  genre: GenreId;
  keyPc: number;
  progression: ProgressionDef;
  bpm: number;
  meter: number;
  levels: Record<InstrumentId, Level>;
  /** 곡마다 다른 seed(hashSeed('jam', song.index, genre)) */
  seed: number;
}

/** 게임 상태 → 잼 구성. 장르는 계획 3 전까지 'rock'(override로 바꿀 수 있음, 개발 도구용), 숙련도 0 */
export function jamSpec(s: GameState, override?: { genre?: GenreId }): JamSpec {
  const genre: GenreId = override?.genre ?? 'rock';
  if (!GENRES[genre]) throw new Error(`모르는 장르: ${genre}`);
  const music = songMusic(s.song.index, genre, 0);
  const levels = {} as Record<InstrumentId, Level>;
  for (const id of INSTRUMENT_IDS) levels[id] = levelOf(s.owned[id]);
  return {
    genre,
    keyPc: music.keyPc,
    progression: music.progression,
    bpm: s.song.bpm,
    meter: s.song.meter,
    levels,
    seed: hashSeed('jam', s.song.index, genre),
  };
}
