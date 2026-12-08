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
});
