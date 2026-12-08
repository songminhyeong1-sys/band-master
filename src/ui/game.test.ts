// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { D } from '../core/num';
import { initialPad, initialState } from '../core/state';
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

  it('atMs를 주면 그 시각으로 판정한다', () => {
    const { game, clock } = setup(); // 기준점 = perf 5000, 90 BPM(한 박 667ms)
    clock.perf = 5800; // 지금은 5800이지만 입력은 그보다 앞선 시각
    game.dispatch({ type: 'tap', atMs: 5300 }); // 박자 밖
    expect(game.getSnapshot().lastTap?.onBeat).toBe(false);
    game.dispatch({ type: 'tap', atMs: 5000 + 667 }); // 다음 박 정박(지금 시각 5800이면 박자 밖)
    expect(game.getSnapshot().lastTap?.onBeat).toBe(true);
  });

  it('미래 시각(perfNow + 1000)이면 무시하고 perfNow로 판정한다', () => {
    const { game, clock } = setup();
    game.dispatch({ type: 'tap', atMs: clock.perf + 1000 });
    expect(game.getSnapshot().lastTap?.onBeat).toBe(true); // perfNow = 기준점 = 정박
    expect(game.getSnapshot().state.notes.toNumber()).toBe(2);
  });

  it('tapOffsetMs를 입력 시각에서 뺀다', () => {
    const clock = { perf: 5000, wall: 1_000_000 };
    const game = new Game({ perfNow: () => clock.perf, wallNow: () => clock.wall, storage: memoryStorage(), tapOffsetMs: 300 });
    clock.perf = 5400;
    game.dispatch({ type: 'tap', atMs: 5300 }); // 5300 - 300 = 5000 = 정박
    expect(game.getSnapshot().lastTap?.onBeat).toBe(true);
  });

  it('setBeatOrigin: 기준점을 바꾸고 패드 기억을 지운다', () => {
    const { game } = setup();
    game.dispatch({ type: 'tap' });
    expect(game.getSnapshot().state.pad.combo).toBe(1);
    game.setBeatOrigin(7777);
    const snap = game.getSnapshot();
    expect(snap.beatOriginMs).toBe(7777);
    expect(snap.state.pad).toEqual(initialPad());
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

  it('세이브 코드를 불러와도 저장소의 더 새 버전 세이브는 덮어쓰지 않는다(의도된 변경: 예전에는 덮어씀)', () => {
    const storage = memoryStorage();
    const newer = JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 1, state: {} });
    storage.setItem(SAVE_KEY, newer);
    const { game } = setup(storage);
    const code = exportCode({ ...initialState(), notes: D(5) }, 1);
    game.dispatch({ type: 'importCode', code });
    expect(game.getSnapshot().state.notes.toNumber()).toBe(5);
    expect(storage.getItem(SAVE_KEY)).toBe(newer);
    expect(game.getSnapshot().saveIssue).toBe('newer');
  });

  it('저장소를 못 쓰던 중 세이브 코드를 불러오면 저장을 다시 시도한다', () => {
    const storage = memoryStorage();
    const orig = storage.getItem;
    storage.getItem = () => {
      throw new Error('SecurityError');
    };
    const { game } = setup(storage);
    expect(game.getSnapshot().saveIssue).toBe('unavailable');
    storage.getItem = orig;
    game.dispatch({ type: 'importCode', code: exportCode({ ...initialState(), notes: D(5) }, 1) });
    expect(game.getSnapshot().saveIssue).toBeNull();
    expect(JSON.parse(storage.getItem(SAVE_KEY)!).version).toBe(SAVE_VERSION);
  });

  it('저장소를 아예 못 쓰는 중 세이브 코드를 불러와도 saveIssue는 unavailable로 남는다', () => {
    const storage = memoryStorage();
    storage.getItem = () => {
      throw new Error('SecurityError');
    };
    storage.setItem = () => {
      throw new Error('SecurityError');
    };
    const { game } = setup(storage);
    expect(game.getSnapshot().saveIssue).toBe('unavailable');
    game.dispatch({ type: 'importCode', code: exportCode({ ...initialState(), notes: D(5) }, 1) });
    expect(game.getSnapshot().state.notes.toNumber()).toBe(5);
    expect(game.getSnapshot().saveIssue).toBe('unavailable');
  });

  it('배경 탭 등으로 60초 넘게 멈췄다 돌아오면 오프라인 규칙(최대 1시간)으로 진행하고 알린다', () => {
    const { game, clock } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 15 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' }); // 초당 0.5
    const before = game.getSnapshot().state.notes.toNumber();
    clock.perf += 2 * 3600 * 1000;
    game.step();
    const snap = game.getSnapshot();
    expect(snap.state.notes.toNumber() - before).toBeCloseTo(0.5 * 3600);
    expect(snap.offline?.seconds).toBe(3600);
    expect(snap.offline?.gained.toNumber()).toBeCloseTo(0.5 * 3600);
  });

  it('60초 이하의 공백은 그냥 tick하고 알림을 띄우지 않는다', () => {
    const { game, clock } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 15 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' });
    clock.perf += 30_000;
    game.step();
    expect(game.getSnapshot().offline).toBeNull();
  });

  it('벽시계가 뒤로 가도 자동 저장한다', () => {
    const { game, clock, storage } = setup();
    clock.wall -= 60_000;
    game.step();
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
  });

  it('저장소를 못 쓰면(unavailable) 저장하지 않는다', () => {
    const storage = memoryStorage();
    storage.getItem = () => {
      throw new Error('SecurityError');
    };
    const setItem = vi.fn();
    storage.setItem = setItem;
    const { game, clock } = setup(storage);
    expect(game.getSnapshot().saveIssue).toBe('unavailable');
    game.save();
    clock.wall += 30_000;
    game.step();
    expect(setItem).not.toHaveBeenCalled();
  });

  it('세션 도중 더 새 버전 세이브가 보이면 newer로 바뀌고 이후 쓰지 않는다', () => {
    const { game, storage, clock } = setup();
    game.save();
    const newer = JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 1, state: {} });
    storage.setItem(SAVE_KEY, newer);
    clock.wall += 30_000;
    game.step();
    expect(game.getSnapshot().saveIssue).toBe('newer');
    clock.wall += 30_000;
    game.step();
    game.save();
    expect(storage.getItem(SAVE_KEY)).toBe(newer);
  });

  it('저장 실패는 failed로 알리고 다음 저장이 성공하면 풀린다', () => {
    const { game, storage } = setup();
    const orig = storage.setItem;
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    game.save();
    expect(game.getSnapshot().saveIssue).toBe('failed');
    storage.setItem = orig;
    game.save();
    expect(game.getSnapshot().saveIssue).toBeNull();
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
  });
});
