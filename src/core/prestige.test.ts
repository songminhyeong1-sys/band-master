import { describe, expect, it } from 'vitest';
import { D } from './num';
import { initialState } from './state';
import { completeSong, songGoal, songPoints } from './song';
import { albumFans, canReleaseAlbum, releaseAlbum } from './album';
import { resetScope } from './prestige';
import { ALBUM_GOAL_GROWTH, BASE_START_NOTES, SONG_GOAL_GROWTH } from '../content/balance';
import { GENRE_RULES } from '../content/genreRules';
import { FIRST_SONG_GOAL } from '../content/songs';

const NOW = 1_700_000_000_000;
function ready(extra: Partial<ReturnType<typeof initialState>> = {}) {
  const s = { ...initialState(), ...extra };
  return { ...s, songEarned: songGoal(s).mul(16), notes: D(5) };
}

describe('곡 층', () => {
  it('첫 곡 목표 = FIRST_SONG_GOAL(락, 앨범 0, 곡 0)', () => {
    expect(songGoal(initialState()).toNumber()).toBe(FIRST_SONG_GOAL);
  });
  it('블루스는 목표 × goalMult, 포인트 ×1.3', () => {
    const s = { ...initialState(), genre: 'blues' as const };
    expect(songGoal(s).toNumber()).toBe(FIRST_SONG_GOAL * GENRE_RULES.blues.goalMult);
    expect(songPoints({ ...s, songEarned: songGoal(s).mul(16) }).toNumber()).toBe(5); // floor(4 × 1.3)
  });
  it('이번 앨범 곡 수만큼 목표가 SONG_GOAL_GROWTH배씩', () => {
    const s = { ...initialState(), album: { songs: 3, pointsEarned: D(0), genresUsed: [] } };
    expect(songGoal(s).toNumber()).toBeCloseTo(FIRST_SONG_GOAL * SONG_GOAL_GROWTH ** 3, -1);
  });
  it('완성: 포인트·앨범 진행·숙련도·기록·새 곡 장르', () => {
    const s = completeSong({ ...ready(), songsCompleted: 1, nextGenre: 'blues' }, NOW);
    expect(s.compositionPoints.toNumber()).toBe(4);
    expect(s.album.songs).toBe(1);
    expect(s.album.pointsEarned.toNumber()).toBe(4);
    expect(s.album.genresUsed).toEqual(['rock']);
    expect(s.mastery.rock).toBe(1);
    expect(s.history).toHaveLength(1);
    expect(s.history[0]).toMatchObject({ index: 0, genre: 'rock', points: 4, completedAt: NOW });
    expect(s.genre).toBe('blues'); // 곡 2개째 완성 → 선곡 열림
    expect(s.song.index).toBe(1);
    expect(s.notes.toNumber()).toBe(BASE_START_NOTES); // 트리 없음 → 바닥값
  });
  it('새 곡 템포는 그 곡 장르의 범위에서 정한다', () => {
    const s = completeSong({ ...ready(), songsCompleted: 1, nextGenre: 'blues' }, NOW);
    expect(s.song.bpm).toBe(77); // 블루스 70~100: 70 + (1×7) % 31
  });
  it('안 열린 장르를 골라 두었으면 락', () => {
    const s = completeSong({ ...ready(), nextGenre: 'jazz' }, NOW);
    expect(s.genre).toBe('rock');
  });
  it('트리 시작 음표', () => {
    const s = completeSong({ ...ready(), tree: ['t-mult1', 't-start1'] }, NOW);
    expect(s.notes.toNumber()).toBe(100);
  });
  it('조건이 안 되면 그대로', () => {
    const s = initialState();
    expect(completeSong(s, NOW)).toBe(s);
  });
  it('기록이 HISTORY_MAX를 넘으면 앞에서 버린다', () => {
    const rec = { index: 0, genre: 'rock' as const, keyPc: 0, progressionId: 'x', bpm: 90, meter: 4, points: 1, completedAt: 1 };
    const s = completeSong({ ...ready(), history: Array.from({ length: 500 }, () => rec) }, NOW);
    expect(s.history).toHaveLength(500);
    expect(s.history[499].completedAt).toBe(NOW);
  });
  it('곡 완성은 작곡 포인트·트리를 건드리지 않고, 루퍼·패드를 비운다', () => {
    const s = completeSong({ ...ready(), tree: ['t-mult1'], looper: { bar: 3, taking: [2], loop: [2] } }, NOW);
    expect(s.tree).toEqual(['t-mult1']);
    expect(s.looper).toEqual(initialState().looper);
  });
});

describe('resetScope', () => {
  it('run은 음표·악기·업그레이드·패드·루퍼를 비운다', () => {
    const s = resetScope({ ...ready(), upgrades: ['pad-1'], owned: { ...initialState().owned, drums: 3 }, tree: ['t-mult1'], compositionPoints: D(7) }, ['run']);
    expect(s.notes.toNumber()).toBe(0);
    expect(s.songEarned.toNumber()).toBe(0);
    expect(s.owned.drums).toBe(0);
    expect(s.upgrades).toEqual([]);
    expect(s.tree).toEqual(['t-mult1']);
    expect(s.compositionPoints.toNumber()).toBe(7);
  });
  it('composition·album', () => {
    const s = resetScope({ ...initialState(), tree: ['t-mult1'], compositionPoints: D(7), album: { songs: 4, pointsEarned: D(9), genresUsed: ['rock'] } }, ['composition', 'album']);
    expect(s.compositionPoints.toNumber()).toBe(0);
    expect(s.tree).toEqual([]);
    expect(s.album).toEqual({ songs: 0, pointsEarned: D(0), genresUsed: [] });
  });
});

describe('앨범 층', () => {
  const albumReady = () => ({
    ...initialState(),
    songsCompleted: 10,
    compositionPoints: D(30),
    tree: ['t-mult1'],
    album: { songs: 10, pointsEarned: D(36), genresUsed: ['rock', 'blues'] as const },
    pedals: { overdrive: 2, compressor: 0, delay: 0, chorus: 0, reverb: 0 },
  });
  it('팬 = floor(√36 × 1.4) = 8', () => {
    expect(albumFans(albumReady()).toNumber()).toBe(8);
  });
  it('조건: 앨범 탭 해금 + 이번 앨범 10곡', () => {
    expect(canReleaseAlbum(albumReady())).toBe(true);
    expect(canReleaseAlbum({ ...albumReady(), album: { songs: 9, pointsEarned: D(1), genresUsed: [] } })).toBe(false);
  });
  it('발매: 팬·앨범 수, 작곡 포인트·트리·앨범 진행 초기화, 페달·숙련도·기록 유지', () => {
    const rec = { index: 3, genre: 'rock' as const, keyPc: 4, progressionId: 'rock-145', bpm: 100, meter: 4, points: 5, completedAt: 1 };
    const before = {
      ...albumReady(),
      mastery: { rock: 6, blues: 4, funk: 0, metal: 0, jazz: 0 },
      history: [rec],
      equipped: ['overdrive' as const],
      managers: { managerRhythm: true, managerHarmony: true, managerLead: false, autoUpgrades: true },
      autoComplete: { enabled: true, minPoints: 3 },
      nextGenre: 'blues' as const,
    };
    const s = releaseAlbum(before, NOW);
    // 설정·기록은 발매에도 살아남는다
    expect(s.history).toEqual([rec]);
    expect(s.equipped).toEqual(['overdrive']);
    expect(s.managers.managerLead).toBe(false);
    expect(s.autoComplete).toEqual({ enabled: true, minPoints: 3 });
    expect(s.nextGenre).toBe('blues');
    expect(s.fans.toNumber()).toBe(8);
    expect(s.albumsReleased).toBe(1);
    expect(s.compositionPoints.toNumber()).toBe(0);
    expect(s.tree).toEqual([]);
    expect(s.album.songs).toBe(0);
    expect(s.pedals.overdrive).toBe(2);
    expect(s.mastery.rock).toBe(6);
    expect(s.songsCompleted).toBe(10);
  });
  it('발매 뒤 새 곡: 번호 +1, 시작 음표 바닥값, 곡 기록은 안 남김, 조건 미달이면 그대로', () => {
    const s = releaseAlbum(albumReady(), NOW);
    expect(s.song.index).toBe(1);
    expect(s.notes.toNumber()).toBe(BASE_START_NOTES);
    expect(s.history).toHaveLength(0);
    const t = { ...albumReady(), album: { songs: 2, pointsEarned: D(1), genresUsed: [] } };
    expect(releaseAlbum(t, NOW)).toBe(t);
  });
  it('발매 뒤 곡 목표는 앨범 수만큼 ×ALBUM_GOAL_GROWTH', () => {
    expect(songGoal(releaseAlbum(albumReady(), NOW)).toNumber()).toBeCloseTo(FIRST_SONG_GOAL * ALBUM_GOAL_GROWTH, -1);
  });
});
