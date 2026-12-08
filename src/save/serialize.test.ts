import { describe, expect, it } from 'vitest';
import { D } from '../core/num';
import { initialState, type GameState } from '../core/state';
import { NewerVersionError, SAVE_VERSION, SaveError, fromJSON, toJSON } from './serialize';

function sample(): GameState {
  const s = initialState();
  return {
    ...s,
    notes: D('1.5e45'),
    songEarned: D(1234.5),
    totalEarned: D('2e50'),
    owned: { ...s.owned, drums: 12, bass: 3 },
    upgrades: ['pad-1', 'drums-x2'],
    compositionPoints: D(7),
    songsCompleted: 2,
    song: { index: 2, bpm: 104, meter: 4 },
    pad: { combo: 5, lastTapBeat: 40, lastOnBeat: 10 },
    playTimeSec: 3600,
  };
}

describe('toJSON / fromJSON', () => {
  it('왕복하면 같은 내용(패드 기억은 초기화)', () => {
    const text = toJSON(sample(), 1000);
    const { state, savedAt } = fromJSON(text);
    expect(savedAt).toBe(1000);
    expect(toJSON(state, 1000)).toBe(text);
    expect(state.pad).toEqual(initialState().pad);
    expect(state.notes.toString()).toBe(D('1.5e45').toString());
  });
  it('빠진 칸은 기본값으로 채운다', () => {
    const text = JSON.stringify({ version: SAVE_VERSION, savedAt: 5, state: { notes: '10' } });
    const { state } = fromJSON(text);
    expect(state.notes.toNumber()).toBe(10);
    expect(state.upgrades).toEqual([]);
    expect(state.owned.drums).toBe(0);
  });
  it('meter가 없는 옛 세이브는 4, 있으면 그 값', () => {
    const old = JSON.stringify({ version: SAVE_VERSION, savedAt: 5, state: { song: { index: 2, bpm: 100 } } });
    expect(fromJSON(old).state.song).toEqual({ index: 2, bpm: 100, meter: 4 });
    const s = initialState();
    const three = toJSON({ ...s, song: { ...s.song, meter: 3 } }, 1);
    expect(fromJSON(three).state.song.meter).toBe(3);
  });
  it('JSON이 아니면 SaveError', () => {
    expect(() => fromJSON('{깨짐')).toThrow(SaveError);
  });
  it('더 새 버전이면 SaveError', () => {
    const text = JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 0, state: {} });
    expect(() => fromJSON(text)).toThrow(SaveError);
    expect(() => fromJSON(text)).toThrow(NewerVersionError);
  });
  it('state가 없거나 객체가 아니면 SaveError', () => {
    for (const state of [undefined, null, 5, 'x', []]) {
      const text = JSON.stringify({ version: SAVE_VERSION, savedAt: 0, state });
      expect(() => fromJSON(text)).toThrow('세이브 형식이 아닙니다');
    }
  });
  it('savedAt이 숫자가 아니면 null', () => {
    const text = JSON.stringify({ version: SAVE_VERSION, state: {} });
    expect(fromJSON(text).savedAt).toBeNull();
    const text2 = JSON.stringify({ version: SAVE_VERSION, savedAt: '5', state: {} });
    expect(fromJSON(text2).savedAt).toBeNull();
  });
  it('숫자가 NaN이면 SaveError', () => {
    const text = JSON.stringify({ version: SAVE_VERSION, savedAt: 0, state: { notes: 'NaN' } });
    expect(() => fromJSON(text)).toThrow(SaveError);
  });
  it('숫자 문자열이 엉망이면 SaveError', () => {
    const text = JSON.stringify({ version: SAVE_VERSION, savedAt: 0, state: { notes: 'abc' } });
    expect(() => fromJSON(text)).toThrow(SaveError);
  });
  it('업그레이드의 중복만 버리고 모르는 id는 지킨다', () => {
    const text = JSON.stringify({
      version: SAVE_VERSION,
      savedAt: 0,
      state: { upgrades: ['pad-1', 'pad-1', '없는것', 'drums-x2'] },
    });
    expect(fromJSON(text).state.upgrades).toEqual(['pad-1', '없는것', 'drums-x2']);
  });
});
