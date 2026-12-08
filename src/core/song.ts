/**
 * 곡 완성(프레스티지 곡 층): 목표, 작곡 포인트, 초기화, 곡 기록.
 */
import { ALBUM_GOAL_GROWTH, HISTORY_MAX, SONG_GOAL_GROWTH } from '../content/balance';
import { GENRE_RULES } from '../content/genreRules';
import { GENRES, songMusic, type GenreId, type SongMusic } from '../content/genres';
import { FIRST_SONG_GOAL } from '../content/songs';
import { D, Decimal } from './num';
import { resetScope, startNewSong, type PrestigeLayer } from './prestige';
import type { GameState, SongRecord } from './state';

/** 곡 목표 = 첫 곡 목표 × 2^(이번 앨범 곡 수) × 10^(발매 앨범 수) × 장르 배율 */
export function songGoal(s: GameState): Decimal {
  return D(FIRST_SONG_GOAL)
    .mul(D(SONG_GOAL_GROWTH).pow(s.album.songs))
    .mul(D(ALBUM_GOAL_GROWTH).pow(s.albumsReleased))
    .mul(GENRE_RULES[s.genre].goalMult);
}

export function canCompleteSong(s: GameState): boolean {
  return s.songEarned.gte(songGoal(s));
}

/** max(1, floor(√(이번 곡 번 음표 / 목표) × 장르 포인트 배율)) */
export function songPoints(s: GameState): Decimal {
  return Decimal.max(1, s.songEarned.div(songGoal(s)).sqrt().mul(GENRE_RULES[s.genre].pointMult).floor());
}

/** 지금 곡의 음악(키·진행). 음악 장르가 아직 없는 게임 장르는 락으로 대신한다 */
export function songMusicOf(s: GameState): SongMusic {
  const g: GenreId = s.genre in GENRES ? (s.genre as GenreId) : 'rock';
  return songMusic(s.song.index, g, s.mastery[s.genre]);
}

export const SONG_LAYER: PrestigeLayer<Decimal> = {
  id: 'song',
  name: '곡 완성',
  can: canCompleteSong,
  reward: songPoints,
  resets: ['run'],
  apply(s, nowWall) {
    if (!canCompleteSong(s)) return s;
    const points = songPoints(s);
    const music = songMusicOf(s);
    const rec: SongRecord = {
      index: s.song.index,
      genre: s.genre,
      keyPc: music.keyPc,
      progressionId: music.progression.id,
      bpm: s.song.bpm,
      meter: s.song.meter,
      points: points.toNumber(),
      completedAt: nowWall,
    };
    const history = [...s.history, rec].slice(-HISTORY_MAX);
    const after: GameState = {
      ...s,
      history,
      compositionPoints: s.compositionPoints.add(points),
      album: {
        songs: s.album.songs + 1,
        pointsEarned: s.album.pointsEarned.add(points),
        genresUsed: s.album.genresUsed.includes(s.genre) ? s.album.genresUsed : [...s.album.genresUsed, s.genre],
      },
      songsCompleted: s.songsCompleted + 1,
      mastery: { ...s.mastery, [s.genre]: s.mastery[s.genre] + 1 },
    };
    return startNewSong(resetScope(after, SONG_LAYER.resets));
  },
};

export function completeSong(s: GameState, nowWall: number): GameState {
  return SONG_LAYER.apply(s, nowWall);
}
