/**
 * 앨범 발매(프레스티지 앨범 층): 이번 앨범 곡 수가 차면 팬을 받고 작곡 포인트·트리를 비운다.
 */
import { ALBUM_SONGS_REQUIRED, FANS_GENRE_BONUS } from '../content/balance';
import { Decimal } from './num';
import { resetScope, startNewSong, type PrestigeLayer } from './prestige';
import type { GameState } from './state';
import { isUnlocked } from './unlocks';

export function canReleaseAlbum(s: GameState): boolean {
  return isUnlocked(s, 'albumTab') && s.album.songs >= ALBUM_SONGS_REQUIRED;
}

/** max(1, floor(√(이번 앨범 받은 포인트) × (1 + 0.2 × 쓴 장르 수))) */
export function albumFans(s: GameState): Decimal {
  return Decimal.max(1, s.album.pointsEarned.sqrt().mul(1 + FANS_GENRE_BONUS * s.album.genresUsed.length).floor());
}

export const ALBUM_LAYER: PrestigeLayer<Decimal> = {
  id: 'album',
  name: '앨범 발매',
  can: canReleaseAlbum,
  reward: albumFans,
  resets: ['run', 'composition', 'album'],
  apply(s) {
    if (!canReleaseAlbum(s)) return s;
    const after: GameState = { ...s, fans: s.fans.add(albumFans(s)), albumsReleased: s.albumsReleased + 1 };
    // 트리가 지워진 뒤의 상태로 새 곡을 시작하므로 시작 음표도 그에 맞는다
    return startNewSong(resetScope(after, ALBUM_LAYER.resets));
  },
};

export function releaseAlbum(s: GameState, nowWall: number): GameState {
  return ALBUM_LAYER.apply(s, nowWall);
}
