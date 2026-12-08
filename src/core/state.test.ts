import { describe, expect, it } from 'vitest';
import { D } from './num';
import { addNotes, initialState, isStateFinite } from './state';

describe('initialState', () => {
  it('음표 0, 악기 0, 첫 곡', () => {
    const s = initialState();
    expect(s.notes.eq(0)).toBe(true);
    expect(s.owned).toEqual({ drums: 0, bass: 0, rhythm: 0, keys: 0, lead: 0 });
    expect(s.upgrades).toEqual([]);
    expect(s.song).toEqual({ index: 0, bpm: 90, meter: 4 });
    expect(s.songsCompleted).toBe(0);
  });
});

describe('initialState 진행 칸', () => {
  it('새 칸의 초깃값', () => {
    const s = initialState();
    expect(s.fans.eq(0)).toBe(true);
    expect(s.tree).toEqual([]);
    expect(s.pedals).toEqual({ overdrive: 0, compressor: 0, delay: 0, chorus: 0, reverb: 0 });
    expect(s.equipped).toEqual([]);
    expect(s.albumsReleased).toBe(0);
    expect(s.album.songs).toBe(0);
    expect(s.album.pointsEarned.eq(0)).toBe(true);
    expect(s.album.genresUsed).toEqual([]);
    expect(s.genre).toBe('rock');
    expect(s.nextGenre).toBe('rock');
    expect(s.mastery).toEqual({ rock: 0, blues: 0, funk: 0, metal: 0, jazz: 0 });
    expect(s.managers).toEqual({ managerRhythm: true, managerHarmony: true, managerLead: true, autoUpgrades: true });
    expect(s.autoComplete).toEqual({ enabled: false, minPoints: 1 });
    expect(s.looper.taking).toEqual([]);
    expect(s.looper.loop).toEqual([]);
    expect(s.history).toEqual([]);
    expect(s.endingSeen).toBe(false);
  });
});

describe('addNotes', () => {
  it('음표·이번 곡·전체 누적에 모두 더한다', () => {
    const s = addNotes(initialState(), D(5));
    expect(s.notes.eq(5)).toBe(true);
    expect(s.songEarned.eq(5)).toBe(true);
    expect(s.totalEarned.eq(5)).toBe(true);
  });
});

describe('isStateFinite', () => {
  it('초기 상태는 참', () => {
    expect(isStateFinite(initialState())).toBe(true);
  });
  it('박자표가 4로 들어 있고, 0이거나 정수가 아니면 거짓', () => {
    expect(initialState().song.meter).toBe(4);
    const s = initialState();
    expect(isStateFinite({ ...s, song: { ...s.song, meter: 0 } })).toBe(false);
    expect(isStateFinite({ ...s, song: { ...s.song, meter: 2.5 } })).toBe(false);
  });
  it('음표가 NaN이면 거짓', () => {
    expect(isStateFinite({ ...initialState(), notes: D(NaN) })).toBe(false);
  });
  it('악기 수가 NaN이면 거짓', () => {
    const s = initialState();
    expect(isStateFinite({ ...s, owned: { ...s.owned, bass: NaN } })).toBe(false);
  });
  it('악기 수가 정수가 아니면 거짓', () => {
    const s = initialState();
    expect(isStateFinite({ ...s, owned: { ...s.owned, drums: 1.5 } })).toBe(false);
  });
  it('완성 곡 수가 음수면 거짓', () => {
    expect(isStateFinite({ ...initialState(), songsCompleted: -1 })).toBe(false);
  });
  it('곡 번호가 정수가 아니면 거짓', () => {
    const s = initialState();
    expect(isStateFinite({ ...s, song: { ...s.song, index: 1.5 } })).toBe(false);
  });
  it('플레이 시간이 음수면 거짓', () => {
    expect(isStateFinite({ ...initialState(), playTimeSec: -1 })).toBe(false);
  });
  it('팬이 음수거나 NaN이면 거짓', () => {
    expect(isStateFinite({ ...initialState(), fans: D(-1) })).toBe(false);
    expect(isStateFinite({ ...initialState(), fans: D(NaN) })).toBe(false);
  });
  it('앨범 기간 포인트가 음수·무한대면 거짓', () => {
    const s = initialState();
    expect(isStateFinite({ ...s, album: { ...s.album, pointsEarned: D(-1) } })).toBe(false);
    expect(isStateFinite({ ...s, album: { ...s.album, pointsEarned: D(Infinity) } })).toBe(false);
  });
  it('발매 앨범·앨범 곡 수·숙련도·페달 레벨이 음수나 소수면 거짓', () => {
    const s = initialState();
    expect(isStateFinite({ ...s, albumsReleased: -1 })).toBe(false);
    expect(isStateFinite({ ...s, album: { ...s.album, songs: 1.5 } })).toBe(false);
    expect(isStateFinite({ ...s, mastery: { ...s.mastery, jazz: -1 } })).toBe(false);
    expect(isStateFinite({ ...s, pedals: { ...s.pedals, delay: 0.5 } })).toBe(false);
  });
  it('자동 곡 완성 최소 포인트가 1 미만이거나 소수면 거짓', () => {
    const s = initialState();
    expect(isStateFinite({ ...s, autoComplete: { enabled: true, minPoints: 0 } })).toBe(false);
    expect(isStateFinite({ ...s, autoComplete: { enabled: true, minPoints: 2.5 } })).toBe(false);
    expect(isStateFinite({ ...s, autoComplete: { enabled: true, minPoints: 3 } })).toBe(true);
  });
});
