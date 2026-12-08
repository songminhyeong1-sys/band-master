import { describe, expect, it } from 'vitest';
import { D } from '../core/num';
import { initialState, NEVER, type GameState, type SongRecord } from '../core/state';
import { PEDAL_MAX_LEVEL } from '../content/pedals';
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

function progressed(): GameState {
  const s = initialState();
  const rec: SongRecord = { index: 3, genre: 'blues', keyPc: 7, progressionId: 'blues-12', bpm: 100, meter: 4, points: 4, completedAt: 1700000000000 };
  return {
    ...s,
    fans: D('1.5e30'),
    tree: ['t-mult1', 't-pad1'],
    pedals: { ...s.pedals, delay: 3, reverb: 1 },
    equipped: ['delay', 'reverb'],
    albumsReleased: 2,
    album: { songs: 4, pointsEarned: D('2.5e20'), genresUsed: ['rock', 'blues'] },
    genre: 'blues',
    nextGenre: 'funk',
    mastery: { ...s.mastery, rock: 5, blues: 2 },
    managers: { ...s.managers, managerLead: false },
    autoComplete: { enabled: true, minPoints: 5 },
    history: [rec],
    endingSeen: true,
  };
}

function wrap(state: unknown): string {
  return JSON.stringify({ version: SAVE_VERSION, savedAt: 0, state });
}

describe('진행 시스템 칸의 저장', () => {
  it('autoComplete.minPoints는 던지지 않고 1 이상 정수로 고쳐 읽는다', () => {
    const read = (minPoints: unknown) => fromJSON(wrap({ autoComplete: { enabled: true, minPoints } })).state.autoComplete.minPoints;
    expect(read(3.8)).toBe(3);
    expect(read(0)).toBe(1);
    expect(read(-5)).toBe(1);
    expect(read('x')).toBe(1);
    expect(read(null)).toBe(1);
    expect(read(undefined)).toBe(1);
  });

  it('옛 세이브(새 칸 없음)를 읽으면 모두 초깃값', () => {
    const { state } = fromJSON(wrap({ notes: '10', songsCompleted: 2 }));
    const init = initialState();
    expect(state.notes.toNumber()).toBe(10);
    expect(state.fans.eq(0)).toBe(true);
    expect(state.tree).toEqual([]);
    expect(state.pedals).toEqual(init.pedals);
    expect(state.equipped).toEqual([]);
    expect(state.albumsReleased).toBe(0);
    expect(state.album.songs).toBe(0);
    expect(state.album.pointsEarned.eq(0)).toBe(true);
    expect(state.album.genresUsed).toEqual([]);
    expect(state.genre).toBe('rock');
    expect(state.nextGenre).toBe('rock');
    expect(state.mastery).toEqual(init.mastery);
    expect(state.managers).toEqual(init.managers);
    expect(state.autoComplete).toEqual({ enabled: false, minPoints: 1 });
    expect(state.looper).toEqual(init.looper);
    expect(state.history).toEqual([]);
    expect(state.endingSeen).toBe(false);
  });
  it('왕복하면 새 칸을 모두 보존한다(Decimal 포함)', () => {
    const s = progressed();
    const text = toJSON(s, 7);
    const { state } = fromJSON(text);
    expect(toJSON(state, 7)).toBe(text);
    expect(state.fans.eq(D('1.5e30'))).toBe(true);
    expect(state.album.pointsEarned.eq(D('2.5e20'))).toBe(true);
    expect(state.tree).toEqual(['t-mult1', 't-pad1']);
    expect(state.pedals.delay).toBe(3);
    expect(state.equipped).toEqual(['delay', 'reverb']);
    expect(state.albumsReleased).toBe(2);
    expect(state.album.songs).toBe(4);
    expect(state.album.genresUsed).toEqual(['rock', 'blues']);
    expect(state.genre).toBe('blues');
    expect(state.nextGenre).toBe('funk');
    expect(state.mastery.rock).toBe(5);
    expect(state.managers.managerLead).toBe(false);
    expect(state.autoComplete).toEqual({ enabled: true, minPoints: 5 });
    expect(state.history).toEqual(s.history);
    expect(state.endingSeen).toBe(true);
  });
  it('모르는 장르는 genre를 rock으로, mastery의 모르는 키는 버린다', () => {
    const { state } = fromJSON(wrap({ genre: 'polka', nextGenre: 'polka', mastery: { polka: 3, blues: 2 } }));
    expect(state.genre).toBe('rock');
    expect(state.nextGenre).toBe('rock');
    expect(state.mastery).toEqual({ rock: 0, blues: 2, funk: 0, metal: 0, jazz: 0 });
    expect('polka' in state.mastery).toBe(false);
  });
  it('모르는 트리 id는 보존하고 중복은 버린다', () => {
    const { state } = fromJSON(wrap({ tree: ['t-mult1', 'future-node', 't-mult1'] }));
    expect(state.tree).toEqual(['t-mult1', 'future-node']);
  });
  it('pedals는 모든 키를 채우고 모르는 키는 버린다', () => {
    const { state } = fromJSON(wrap({ pedals: { delay: 2, fuzz: 5 } }));
    expect(state.pedals).toEqual({ overdrive: 0, compressor: 0, delay: 2, chorus: 0, reverb: 0 });
  });
  it('equipped의 모르는 페달은 버리고 중복을 제거한다', () => {
    const { state } = fromJSON(wrap({ albumsReleased: 3, pedals: { delay: 1, chorus: 2 }, equipped: ['delay', 'fuzz', 'delay', 'chorus', 7] }));
    expect(state.equipped).toEqual(['delay', 'chorus']);
  });
  it('equipped에서 레벨 0 페달은 버린다', () => {
    const { state } = fromJSON(wrap({ albumsReleased: 3, pedals: { delay: 1 }, equipped: ['chorus', 'delay'] }));
    expect(state.equipped).toEqual(['delay']);
  });
  it('equipped는 열린 슬롯 수까지만 남긴다', () => {
    const pedals = { overdrive: 1, compressor: 1, delay: 1, chorus: 1 };
    const equipped = ['overdrive', 'compressor', 'delay', 'chorus'];
    expect(fromJSON(wrap({ albumsReleased: 2, pedals, equipped })).state.equipped).toEqual(['overdrive', 'compressor']);
    expect(fromJSON(wrap({ albumsReleased: 0, pedals, equipped })).state.equipped).toEqual([]);
  });
  it('페달 레벨은 0~PEDAL_MAX_LEVEL로 맞춘다', () => {
    const { state } = fromJSON(wrap({ pedals: { delay: 99, chorus: -3, reverb: 4 } }));
    expect(state.pedals.delay).toBe(PEDAL_MAX_LEVEL);
    expect(state.pedals.chorus).toBe(0);
    expect(state.pedals.reverb).toBe(4);
  });
  it('열리지 않은 다음 곡 장르는 지금 장르로, 지금 장르도 안 열렸으면 락으로', () => {
    // 블루스는 곡 1, 재즈는 앨범 3에 열림
    expect(fromJSON(wrap({ songsCompleted: 2, genre: 'blues', nextGenre: 'jazz' })).state.nextGenre).toBe('blues');
    expect(fromJSON(wrap({ songsCompleted: 0, genre: 'blues', nextGenre: 'jazz' })).state.nextGenre).toBe('rock');
    expect(fromJSON(wrap({ albumsReleased: 3, nextGenre: 'jazz' })).state.nextGenre).toBe('jazz');
  });
  it('looper는 세이브에 있어도 초깃값', () => {
    const { state } = fromJSON(wrap({ looper: { bar: 12, taking: [1, 2], loop: [1] } }));
    expect(state.looper).toEqual({ bar: NEVER, taking: [], loop: [] });
  });
  it('history는 항목마다 검증하고 틀린 항목만 버린다', () => {
    const good = progressed().history[0];
    const bad = [
      { ...good, genre: 'polka' },
      { ...good, keyPc: 12 },
      { ...good, bpm: 0 },
      { ...good, progressionId: 5 },
      { ...good, completedAt: 'x' },
      null,
      'str',
    ];
    const { state } = fromJSON(wrap({ history: [bad[0], good, ...bad.slice(1), { ...good, index: 4 }] }));
    expect(state.history).toEqual([good, { ...good, index: 4 }]);
  });
  it('history가 배열이 아니면 빈 배열', () => {
    expect(fromJSON(wrap({ history: 'x' })).state.history).toEqual([]);
  });
  it('음수·소수 mastery는 SaveError', () => {
    expect(() => fromJSON(wrap({ mastery: { rock: -1 } }))).toThrow(SaveError);
    expect(() => fromJSON(wrap({ pedals: { delay: 1.5 } }))).toThrow(SaveError);
    expect(() => fromJSON(wrap({ fans: '-1' }))).toThrow(SaveError);
  });
});
