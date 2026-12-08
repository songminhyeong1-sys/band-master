/**
 * 잼 구성(JamSpec): 게임 상태에서 장르·키·진행·악기 단계를 뽑아 한 곳에 모은다.
 */
import { GENRES, songMusic, type GenreId, type ProgressionDef } from '../../content/genres';
import { INSTRUMENT_IDS, type InstrumentId } from '../../content/instruments';
import { songMusicOf } from '../../core/song';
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

/**
 * 게임 상태 → 잼 구성. 장르·키·진행은 곡 기록과 같은 규칙(songMusicOf)을 쓴다.
 * override(개발 도구)로 다른 음악 장르를 고르면 그 장르로 곡 음악을 다시 계산한다(숙련도는 그 장르 몫).
 */
export function jamSpec(s: GameState, override?: { genre?: GenreId }): JamSpec {
  const og = override?.genre;
  if (og !== undefined && !GENRES[og]) throw new Error(`모르는 장르: ${og}`);
  const base = songMusicOf(s);
  const music = og !== undefined && og !== base.genre ? songMusic(s.song.index, og, s.mastery[og]) : base;
  const genre = music.genre;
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
