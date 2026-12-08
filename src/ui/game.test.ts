// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { D } from '../core/num';
import { initialState } from '../core/state';
import { exportCode } from '../save/code';
import { SAVE_VERSION } from '../save/serialize';
import { SAVE_KEY, saveGame } from '../save/storage';
import { memoryStorage } from '../test/memoryStorage';
import { Game } from './game';

function setup(storage = memoryStorage(), wall = 1_000_000) {
  const clock = { perf: 5000, wall };
  const game = new Game({ perfNow: () => clock.perf, wallNow: () => clock.wall, storage });
  return { game, clock, storage };
}

describe('Game', () => {
  it('저장이 없으면 새 게임', () => {
    const { game } = setup();
    expect(game.getSnapshot().loadSource).toBe('new');
    expect(game.getSnapshot().state.notes.eq(0)).toBe(true);
  });

  it('시작 시각에 패드를 누르면 정박 2 ♪', () => {
    const { game } = setup();
    game.dispatch({ type: 'tap' });
    const snap = game.getSnapshot();
    expect(snap.state.notes.toNumber()).toBe(2);
    expect(snap.lastTap?.onBeat).toBe(true);
    expect(snap.tapSeq).toBe(1);
  });

  it('구독자에게 알리고 스냅숏을 새로 만든다', () => {
    const { game } = setup();
    let calls = 0;
    const off = game.subscribe(() => calls++);
    const before = game.getSnapshot();
    game.dispatch({ type: 'devAddNotes', amount: 15 });
    expect(calls).toBe(1);
    expect(game.getSnapshot()).not.toBe(before);
    off();
  });

  it('step은 흐른 시간만큼 진행(속도 배율 포함)', () => {
    const { game, clock } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 15 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' });
    clock.perf += 2000;
    game.step();
    expect(game.getSnapshot().state.notes.toNumber()).toBeCloseTo(1);
    game.dispatch({ type: 'devSpeed', speed: 10 });
    clock.perf += 2000;
    game.step();
    expect(game.getSnapshot().state.notes.toNumber()).toBeCloseTo(11);
  });

  it('30초마다 자동 저장', () => {
    const { game, clock, storage } = setup();
    game.step();
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    clock.wall += 30_000;
    game.step();
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
  });

  it('다시 열면 오프라인 진행을 알려 준다', () => {
    const storage = memoryStorage();
    const s = initialState();
    saveGame(storage, { ...s, owned: { ...s.owned, drums: 10 } }, 1_000_000);
    const { game } = setup(storage, 1_000_000 + 100_000);
    const snap = game.getSnapshot();
    expect(snap.loadSource).toBe('main');
    expect(snap.offline?.seconds).toBe(100);
    expect(snap.offline?.gained.toNumber()).toBeCloseTo(500);
    game.dispatch({ type: 'dismissOffline' });
    expect(game.getSnapshot().offline).toBeNull();
  });

  it('곡 완성하면 바로 저장', () => {
    const { game, storage } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    game.dispatch({ type: 'completeSong' });
    expect(game.getSnapshot().state.songsCompleted).toBe(1);
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
  });

  it('잘못된 세이브 코드는 안내만', () => {
    const { game } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 5 });
    game.dispatch({ type: 'importCode', code: 'hello' });
    const snap = game.getSnapshot();
    expect(snap.importError).toBe('Band Master 세이브 코드가 아닙니다');
    expect(snap.state.notes.toNumber()).toBe(5);
  });

  it('올바른 세이브 코드는 상태를 바꾸고 저장', () => {
    const { game, storage } = setup();
    const code = exportCode({ ...initialState(), notes: D(777) }, 1);
    game.dispatch({ type: 'importCode', code });
    expect(game.getSnapshot().state.notes.toNumber()).toBe(777);
    expect(game.getSnapshot().importError).toBeNull();
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
  });

  it('exportCode는 지금 상태를 코드로', () => {
    const { game } = setup();
    expect(game.exportCode().startsWith('BM1.')).toBe(true);
  });

  it('더 새 버전 세이브로 열면 저장·자동 저장이 저장소를 건드리지 않는다', () => {
    const storage = memoryStorage();
    const newer = JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 1, state: {} });
    storage.setItem(SAVE_KEY, newer);
    const { game, clock } = setup(storage);
    expect(game.getSnapshot().loadSource).toBe('newer');
    game.save();
    clock.wall += 30_000;
    game.step();
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    game.dispatch({ type: 'completeSong' });
    expect(storage.getItem(SAVE_KEY)).toBe(newer);
    expect(storage.length).toBe(1);
  });

  it('세이브 코드를 불러오면 저장 막힘이 풀린다', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 1, state: {} }));
    const { game } = setup(storage);
    const code = exportCode({ ...initialState(), notes: D(5) }, 1);
    game.dispatch({ type: 'importCode', code });
    expect(JSON.parse(storage.getItem(SAVE_KEY)!).version).toBe(SAVE_VERSION);
  });

  it('벽시계가 뒤로 가도 자동 저장한다', () => {
    const { game, clock, storage } = setup();
    clock.wall -= 60_000;
    game.step();
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
  });
});
