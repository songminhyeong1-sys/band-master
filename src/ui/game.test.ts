// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { D } from '../core/num';
import { songGoal } from '../core/song';
import { initialPad, initialState, type GameState } from '../core/state';
import { exportCode } from '../save/code';
import { SAVE_VERSION } from '../save/serialize';
import { SAVE_KEY, saveGame } from '../save/storage';
import { memoryStorage } from '../test/memoryStorage';
import { JamScheduler, LOOKAHEAD_MS, TICK_MS, type ScheduledNote } from '../audio/engine/scheduler';
import { Game, NEW_SONG_LEAD_MS } from './game';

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

  it('atMs를 주면 그 시각으로 판정한다(perfNow와 다르게)', () => {
    const { game, clock } = setup(); // 기준점 = perf 5000, 90 BPM(한 박 666.67ms, 3박 = 2000ms)
    clock.perf = 5300; // 지금 시각이면 박자 밖
    game.dispatch({ type: 'tap', atMs: 5000 }); // 입력 시각은 정박
    expect(game.getSnapshot().lastTap?.onBeat).toBe(true);
    clock.perf = 5800; // 지금 시각이면 박자 밖(다음 박에서 133ms)
    game.dispatch({ type: 'tap', atMs: 5667 }); // 입력 시각은 다음 박 정박
    expect(game.getSnapshot().lastTap).toMatchObject({ counted: true, onBeat: true });
  });

  /** now에서 atMs로 한 번 눌렀을 때 정박 판정이 났는지. 기준점 5000, 박 3 = 7000, 박 6 = 9000 */
  function onBeatFor(now: number, atMs: number): boolean {
    const { game, clock } = setup();
    clock.perf = now;
    game.dispatch({ type: 'tap', atMs });
    return game.getSnapshot().lastTap!.onBeat;
  }

  it('atMs 경계: now + 50은 받고 now + 51은 now로 판정', () => {
    // now = 6900(박 3에서 -100ms, 박자 밖). atMs 6950은 박에서 -50ms(정박)
    expect(onBeatFor(6900, 6950)).toBe(true);
    expect(onBeatFor(6900, 6951)).toBe(false);
  });

  it('atMs가 NaN·0·1초보다 오래됐으면 now로 판정', () => {
    // now = 7100(박 3에서 +100ms, 박자 밖)
    expect(onBeatFor(7100, 7000)).toBe(true); // 100ms 전 입력은 받는다
    expect(onBeatFor(7100, NaN)).toBe(false);
    expect(onBeatFor(7100, 0)).toBe(false);
    expect(onBeatFor(9100, 7000)).toBe(false); // 2100ms 전(now - 2000보다 오래됨)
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
    expect(snap.offline?.songs).toBe(0);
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

  it('곡 완성하면 박자 기준점이 그 순간의 perfNow + NEW_SONG_LEAD_MS가 된다', () => {
    const { game, clock } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    clock.perf = 12_345;
    game.dispatch({ type: 'completeSong' });
    expect(game.getSnapshot().beatOriginMs).toBe(12_345 + NEW_SONG_LEAD_MS);
  });

  it('곡 완성 시 알림이 한 번만 가고, 새 곡 스냅샷은 이미 새 기준점을 가진다', () => {
    const { game, clock } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    clock.perf = 12_345;
    const seen: { index: number; origin: number }[] = [];
    game.subscribe(() => {
      const s = game.getSnapshot();
      seen.push({ index: s.state.song.index, origin: s.beatOriginMs });
    });
    const before = game.getSnapshot().state.song.index;
    game.dispatch({ type: 'completeSong' });
    const fresh = seen.filter((x) => x.index !== before);
    expect(fresh.length).toBeGreaterThan(0);
    for (const x of fresh) expect(x.origin).toBe(12_345 + NEW_SONG_LEAD_MS);
  });

  it('곡이 안 바뀌면 박자 기준점도 그대로', () => {
    const { game, clock } = setup();
    clock.perf = 9000;
    game.dispatch({ type: 'completeSong' });
    expect(game.getSnapshot().state.songsCompleted).toBe(0);
    expect(game.getSnapshot().beatOriginMs).toBe(5000);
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

  function withDrums() {
    const r = setup();
    r.game.dispatch({ type: 'devAddNotes', amount: 15 });
    r.game.dispatch({ type: 'buyInstrument', id: 'drums' }); // 초당 0.5
    return { ...r, before: r.game.getSnapshot().state.notes.toNumber() };
  }

  it('열어 둔 탭의 61초 공백 세 번은 모두 온라인 시간(알림 없음, 183초치 전부)', () => {
    const { game, clock, before } = withDrums();
    for (let i = 0; i < 3; i++) {
      clock.perf += 61_000;
      game.step();
    }
    const snap = game.getSnapshot();
    expect(snap.offline).toBeNull();
    expect(snap.state.notes.toNumber() - before).toBeCloseTo(0.5 * 183);
  });

  it('60초 이하 공백도 그만큼 진행한다', () => {
    const { game, clock, before } = withDrums();
    clock.perf += 60_000;
    game.step();
    expect(game.getSnapshot().state.notes.toNumber() - before).toBeCloseTo(30);
    expect(game.getSnapshot().offline).toBeNull();
  });

  it('2분 넘는 공백(절전 등)은 오프라인 규칙: 최대 1시간 + 알림', () => {
    const { game, clock, before } = withDrums();
    clock.perf += 2 * 3600 * 1000;
    game.step();
    const snap = game.getSnapshot();
    expect(snap.state.notes.toNumber() - before).toBeCloseTo(0.5 * 3600);
    expect(snap.offline?.seconds).toBe(3600);
    expect(snap.offline?.gained.toNumber()).toBeCloseTo(0.5 * 3600);
  });

  it('닫지 않은 알림이 있으면 다음 오프라인 공백이 더해진다', () => {
    const { game, clock } = withDrums();
    for (let i = 0; i < 2; i++) {
      clock.perf += 2 * 3600 * 1000;
      game.step();
    }
    const o = game.getSnapshot().offline!;
    expect(o.seconds).toBe(7200);
    expect(o.gained.toNumber()).toBeCloseTo(0.5 * 7200);
  });

  it('획득이 0이면 알림을 띄우지 않는다', () => {
    const { game, clock } = setup(); // 악기 없음
    clock.perf += 2 * 3600 * 1000;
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

  it('onEvent: 센 탭만 알리고, 무시된 탭·해제 뒤에는 알리지 않는다', () => {
    const { game } = setup();
    const fn = vi.fn();
    const off = game.onEvent(fn);
    game.dispatch({ type: 'tap' });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0]).toMatchObject({ type: 'tap', result: { counted: true, onBeat: true } });
    game.dispatch({ type: 'tap' }); // 같은 박: 세지 않음
    expect(fn).toHaveBeenCalledTimes(1);
    off();
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('onEvent: 상태가 바뀐 구매만 purchase를 알린다', () => {
    const { game } = setup();
    const fn = vi.fn();
    game.onEvent(fn);
    game.dispatch({ type: 'buyInstrument', id: 'drums' }); // 음표 없음: 안 바뀜
    expect(fn).not.toHaveBeenCalled();
    game.dispatch({ type: 'devAddNotes', amount: 100 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith({ type: 'purchase' });
  });

  it('onEvent: 곡이 실제로 바뀐 경우만 songComplete를 알린다', () => {
    const { game } = setup();
    const fn = vi.fn();
    // 곡 1 완성은 선곡 마일스톤도 열므로 songComplete만 걸러서 센다
    game.onEvent((e) => e.type === 'songComplete' && fn(e));
    game.dispatch({ type: 'completeSong' }); // 목표 미달: 안 바뀜
    expect(fn).not.toHaveBeenCalled();
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    game.dispatch({ type: 'completeSong' });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith({ type: 'songComplete' });
  });
});

describe('Game 자동 곡 완성', () => {
  /** 앨범 1장 발매(자동 곡 완성 해금)·켜짐·목표를 넘긴 상태 */
  function autoReady(): GameState {
    const s0 = initialState();
    const s: GameState = {
      ...s0,
      albumsReleased: 1,
      autoComplete: { enabled: true, minPoints: 1 },
      pad: { combo: 3, lastTapBeat: 4, lastOnBeat: 4 },
    };
    return { ...s, songEarned: songGoal(s).mul(2), notes: D(5) };
  }

  it('step의 자동 완성: 새 곡 기준점·탭 표시 초기화·songComplete 알림 한 번', () => {
    const storage = memoryStorage();
    saveGame(storage, autoReady(), 1_000_000);
    const { game, clock } = setup(storage, 1_000_000); // 같은 시각에 열어 오프라인 없음
    // 열자마자 아직 곡이 안 바뀐 상태여야 한다(저장된 상태는 tick 전)
    const events: string[] = [];
    game.onEvent((e) => events.push(e.type));
    game.dispatch({ type: 'tap' });
    clock.perf += 1000;
    const before = game.getSnapshot().state.song.index;
    game.step();
    const snap = game.getSnapshot();
    expect(snap.state.song.index).toBe(before + 1);
    expect(snap.state.songsCompleted).toBe(1);
    expect(snap.beatOriginMs).toBe(clock.perf + NEW_SONG_LEAD_MS);
    expect(snap.lastTap).toBeNull();
    expect(snap.state.pad).toEqual(initialPad());
    expect(events.filter((e) => e === 'songComplete')).toHaveLength(1);
  });

  it('잠자기 공백 중 자동 완성도 같은 처리', () => {
    const storage = memoryStorage();
    saveGame(storage, autoReady(), 1_000_000);
    const { game, clock } = setup(storage, 1_000_000);
    const events: string[] = [];
    game.onEvent((e) => events.push(e.type));
    clock.perf += 3 * 3600 * 1000;
    game.step();
    const snap = game.getSnapshot();
    expect(snap.state.songsCompleted).toBeGreaterThan(0);
    expect(snap.beatOriginMs).toBe(clock.perf + NEW_SONG_LEAD_MS);
    expect(snap.lastTap).toBeNull();
    expect(events.filter((e) => e === 'songComplete')).toHaveLength(1);
  });

  it('다시 열 때의 오프라인 중 자동 완성: 곡이 바뀌고 패드 기억이 비워진다', () => {
    const storage = memoryStorage();
    saveGame(storage, autoReady(), 1_000_000);
    const { game, clock } = setup(storage, 1_000_000 + 100_000);
    const snap = game.getSnapshot();
    expect(snap.state.songsCompleted).toBe(1);
    expect(snap.state.song.index).toBe(1);
    expect(snap.state.pad).toEqual(initialPad());
    expect(snap.beatOriginMs).toBe(clock.perf);
  });

  it('다시 열 때 오프라인에 완성한 곡 수를 알림에 담는다', () => {
    const storage = memoryStorage();
    saveGame(storage, autoReady(), 1_000_000);
    const { game } = setup(storage, 1_000_000 + 100_000);
    expect(game.getSnapshot().offline?.songs).toBe(1);
  });

  it('잠자기 공백에 곡만 완성해도(번 음표 0) 알림에 곡 수가 담긴다', () => {
    const storage = memoryStorage();
    saveGame(storage, autoReady(), 1_000_000); // 악기 없음 → 번 음표 0
    const { game, clock } = setup(storage, 1_000_000);
    clock.perf += 3 * 3600 * 1000;
    game.step();
    const o = game.getSnapshot().offline;
    expect(o?.songs).toBe(1);
    expect(o?.seconds).toBe(3600);
  });
});


describe('Game 루퍼', () => {
  /** 곡 3개를 완성해 루퍼가 열린 세이브로 시작. 120 BPM = 마디 2초, 기준점 perf 5000 */
  function looperGame() {
    const storage = memoryStorage();
    const s = initialState();
    saveGame(storage, { ...s, songsCompleted: 3, song: { ...s.song, bpm: 120 } }, 1_000_000);
    return setup(storage, 1_000_000);
  }

  it('센 탭을 녹음하고 다음 마디 step에서 루퍼 몫만큼 음표가 늘어난다', () => {
    const { game, clock } = looperGame();
    game.dispatch({ type: 'tap' }); // 박 0, 정박 배율 2 → 음표 2
    expect(game.getSnapshot().state.looper.taking).toEqual([2]);
    expect(game.getSnapshot().looperActive).toBe(false);
    const before = game.getSnapshot().state.notes.toNumber();
    clock.perf = 5000 + 2500; // 마디 1 안(2000ms 이후), 흐른 시간 2.5초
    game.step();
    const snap = game.getSnapshot();
    expect(snap.looperActive).toBe(true);
    expect(snap.looperBeats).toBe(1);
    // base 1 × Σloop 2 × 효율 0.5 × (2.5초 / 마디 2초)
    expect(snap.state.notes.toNumber() - before).toBeCloseTo(1 * 2 * 0.5 * (2.5 / 2), 9);
  });

  it('해금 전에는 녹음하지 않고 루퍼 음표도 없다', () => {
    const { game, clock } = setup();
    game.dispatch({ type: 'tap' });
    expect(game.getSnapshot().state.looper.taking).toEqual([]);
    const before = game.getSnapshot().state.notes.toNumber();
    clock.perf += 5000;
    game.step();
    expect(game.getSnapshot().state.notes.toNumber()).toBe(before);
  });

  it('오프라인(절전) 경로에서는 루퍼가 돌지 않는다', () => {
    const { game, clock } = looperGame();
    game.dispatch({ type: 'tap' });
    const before = game.getSnapshot().state.notes.toNumber();
    clock.perf += 3 * 3600 * 1000;
    game.step();
    expect(game.getSnapshot().state.notes.toNumber()).toBe(before);
  });
});


describe('Game 진행 동작', () => {
  /** 상태를 저장해 둔 채 같은 시각에 연다(오프라인 없음) */
  function from(patch: Partial<GameState>) {
    const storage = memoryStorage();
    saveGame(storage, { ...initialState(), ...patch }, 1_000_000);
    return setup(storage, 1_000_000);
  }

  it('chooseGenre: 열린 장르만 nextGenre가 된다', () => {
    const { game } = from({ songsCompleted: 1 });
    game.dispatch({ type: 'chooseGenre', genre: 'blues' });
    expect(game.getSnapshot().state.nextGenre).toBe('blues');
    game.dispatch({ type: 'chooseGenre', genre: 'jazz' }); // 앨범 3장 필요
    expect(game.getSnapshot().state.nextGenre).toBe('blues');
  });

  it('buyNode: 포인트를 쓰고 노드를 얻는다(purchase 알림), 못 사면 그대로', () => {
    const { game } = from({ compositionPoints: D(10) });
    const fn = vi.fn();
    game.onEvent(fn);
    game.dispatch({ type: 'buyNode', id: 'nope' });
    expect(fn).not.toHaveBeenCalled();
    const root = game.getSnapshot().state;
    game.dispatch({ type: 'buyNode', id: 't-pad1' });
    const st = game.getSnapshot().state;
    expect(st.tree).toContain('t-pad1');
    expect(st.compositionPoints.lt(root.compositionPoints)).toBe(true);
    expect(fn).toHaveBeenCalledWith({ type: 'purchase' });
  });

  it('buyPedal·equipPedal·unequipPedal', () => {
    const { game } = from({ albumsReleased: 1, fans: D(100) });
    game.dispatch({ type: 'buyPedal', id: 'overdrive' });
    expect(game.getSnapshot().state.pedals.overdrive).toBe(1);
    expect(game.getSnapshot().state.fans.lt(100)).toBe(true);
    game.dispatch({ type: 'equipPedal', id: 'overdrive' });
    expect(game.getSnapshot().state.equipped).toEqual(['overdrive']);
    game.dispatch({ type: 'unequipPedal', id: 'overdrive' });
    expect(game.getSnapshot().state.equipped).toEqual([]);
  });

  it('toggleManager·dismissEnding', () => {
    const { game } = setup();
    game.dispatch({ type: 'toggleManager', id: 'managerLead', on: false });
    expect(game.getSnapshot().state.managers.managerLead).toBe(false);
    game.dispatch({ type: 'dismissEnding' });
    expect(game.getSnapshot().state.endingSeen).toBe(true);
  });

  it('setAutoComplete: minPoints는 1 이상 정수로 고치고, NaN·무한대는 이전 값을 지킨다', () => {
    const { game } = setup();
    const auto = () => game.getSnapshot().state.autoComplete;
    game.dispatch({ type: 'setAutoComplete', enabled: true, minPoints: 7.9 });
    expect(auto()).toEqual({ enabled: true, minPoints: 7 });
    game.dispatch({ type: 'setAutoComplete', enabled: true, minPoints: 0 });
    expect(auto().minPoints).toBe(1);
    game.dispatch({ type: 'setAutoComplete', enabled: true, minPoints: 5 });
    game.dispatch({ type: 'setAutoComplete', enabled: false, minPoints: NaN });
    expect(auto()).toEqual({ enabled: false, minPoints: 5 });
    game.dispatch({ type: 'setAutoComplete', enabled: true, minPoints: Infinity });
    expect(auto().minPoints).toBe(5);
  });

  it('devAdd: 포인트·팬·곡·앨범', () => {
    const { game } = setup();
    game.dispatch({ type: 'devAdd', what: 'cp', amount: 5 });
    game.dispatch({ type: 'devAdd', what: 'fans', amount: 3 });
    game.dispatch({ type: 'devAdd', what: 'songs', amount: 4 });
    game.dispatch({ type: 'devAdd', what: 'albums', amount: 2 });
    const st = game.getSnapshot().state;
    expect([st.compositionPoints.toNumber(), st.fans.toNumber(), st.songsCompleted, st.albumsReleased]).toEqual([5, 3, 4, 2]);
  });

  it('releaseAlbum: 곡이 바뀌어 기준점·songComplete, 이어서 albumRelease, 팬을 받는다', () => {
    const { game, clock } = from({
      songsCompleted: 10,
      album: { songs: 10, pointsEarned: D(36), genresUsed: ['rock'] },
    });
    const events: string[] = [];
    game.onEvent((e) => events.push(e.type));
    clock.perf = 20_000;
    game.dispatch({ type: 'releaseAlbum' });
    const snap = game.getSnapshot();
    expect(snap.state.albumsReleased).toBe(1);
    expect(snap.state.fans.gt(0)).toBe(true);
    expect(snap.beatOriginMs).toBe(20_000 + NEW_SONG_LEAD_MS);
    expect(events.filter((e) => e !== 'milestone')).toEqual(['songComplete', 'albumRelease']);
    game.dispatch({ type: 'releaseAlbum' }); // 조건 미달: 아무 일 없음
    expect(events.filter((e) => e === 'albumRelease')).toHaveLength(1);
  });

  it('곡 4 → 5 완성: milestone 알림 한 번, pendingNotices에 쌓이고 dismissNotice로 지운다', () => {
    const { game } = from({ songsCompleted: 4 });
    const ms: string[] = [];
    game.onEvent((e) => e.type === 'milestone' && ms.push(e.milestone.text));
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    game.dispatch({ type: 'completeSong' });
    expect(ms).toHaveLength(1);
    expect(game.getSnapshot().pendingNotices).toHaveLength(1);
    expect(game.getSnapshot().pendingNotices[0].text).toBe(ms[0]);
    game.dispatch({ type: 'dismissNotice' });
    expect(game.getSnapshot().pendingNotices).toHaveLength(0);
    game.dispatch({ type: 'dismissNotice' }); // 비어 있어도 안전
  });

  it('devAdd로 곡 수가 문턱을 넘어도 milestone이 난다', () => {
    const { game } = setup();
    const fn = vi.fn();
    game.onEvent((e) => e.type === 'milestone' && fn());
    game.dispatch({ type: 'devAdd', what: 'songs', amount: 3 }); // 선곡(1), 루퍼(3)
    expect(fn).toHaveBeenCalledTimes(2);
    expect(game.getSnapshot().pendingNotices).toHaveLength(2);
  });

  it('devAdd songs는 이번 앨범 곡 수도 올려 앨범을 발매할 수 있게 한다', () => {
    const { game } = setup();
    game.dispatch({ type: 'devAdd', what: 'songs', amount: 10 });
    const s = game.getSnapshot().state;
    expect(s.songsCompleted).toBe(10);
    expect(s.album.songs).toBe(10);
    game.dispatch({ type: 'releaseAlbum' });
    expect(game.getSnapshot().state.albumsReleased).toBe(1);
  });

  it('엔딩 마일스톤(앨범 5장)은 엔딩 화면이 알리므로 알림 목록에 넣지 않는다', () => {
    const { game } = setup();
    game.dispatch({ type: 'devAdd', what: 'albums', amount: 5 });
    const texts = game.getSnapshot().pendingNotices.map((m) => m.text);
    expect(texts).toHaveLength(3); // 앨범 1·2·3
    expect(texts.some((x) => x.includes('엔딩'))).toBe(false);
  });

  it('세이브 코드를 불러올 때는 milestone을 보내지 않고 알림을 비운다', () => {
    const { game } = setup();
    const fn = vi.fn();
    game.onEvent(fn);
    game.dispatch({ type: 'importCode', code: exportCode({ ...initialState(), songsCompleted: 8 }, 1) });
    expect(fn).not.toHaveBeenCalled();
    expect(game.getSnapshot().pendingNotices).toEqual([]);
  });

  it('자동 완성(step)으로 곡이 바뀌면 기준점이 바뀌고 songComplete·milestone 알림', () => {
    const s: GameState = { ...initialState(), albumsReleased: 1, autoComplete: { enabled: true, minPoints: 1 } };
    const { game, clock } = from({ ...s, songEarned: songGoal(s).mul(2), notes: D(5) });
    const events: string[] = [];
    game.onEvent((e) => events.push(e.type));
    clock.perf += 1000;
    game.step();
    expect(game.getSnapshot().beatOriginMs).toBe(clock.perf + NEW_SONG_LEAD_MS);
    expect(events).toContain('songComplete');
    expect(events).toContain('milestone'); // 곡 1 = 선곡
  });

  it('불러오는 동안(오프라인) 닿은 마일스톤은 알림 목록에만 쌓인다', () => {
    const s: GameState = { ...initialState(), albumsReleased: 1, autoComplete: { enabled: true, minPoints: 1 } };
    const storage = memoryStorage();
    saveGame(storage, { ...s, songEarned: songGoal(s).mul(2), notes: D(5) }, 1_000_000);
    const { game } = setup(storage, 1_010_000);
    expect(game.getSnapshot().state.songsCompleted).toBeGreaterThan(0);
    expect(game.getSnapshot().pendingNotices.length).toBeGreaterThan(0);
  });

  it('이벤트 듣는 쪽이 던져도 다음 듣는 쪽은 호출되고 dispatch는 던지지 않는다', () => {
    const { game } = setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const second = vi.fn();
    game.onEvent(() => {
      throw new Error('boom');
    });
    game.onEvent(second);
    expect(() => game.dispatch({ type: 'tap' })).not.toThrow();
    expect(second).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('Game 새 곡 첫 마디', () => {
  it('NEW_SONG_LEAD_MS는 스케줄러 tick 간격보다 길고 미리 예약 길이보다 짧다', () => {
    expect(NEW_SONG_LEAD_MS).toBeGreaterThan(TICK_MS);
    expect(NEW_SONG_LEAD_MS).toBeLessThan(LOOKAHEAD_MS);
  });

  it('곡이 바뀐 뒤 스케줄러가 한 tick 늦게 돌아도 새 곡의 마디 0(첫 박 음까지)을 예약한다', () => {
    const { game, clock } = setup();
    const starts: number[] = [];
    const played: ScheduledNote[] = [];
    const sched = new JamScheduler({
      perfNow: () => clock.perf,
      anchor: () => ({ ctxTime: clock.perf / 1000, perfMs: clock.perf, latencySec: 0 }),
      grid: () => {
        const s = game.getSnapshot();
        return { originMs: s.beatOriginMs, bpm: s.state.song.bpm, meter: s.state.song.meter };
      },
      render: () => [{ part: 'drums', beat: 0, dur: 0.5, midi: 36, vel: 0.8, drum: true, offsetSec: 0 }],
      play: (n) => void played.push(...n),
      onBarStart: (bar) => void starts.push(bar),
    });
    sched.tick(); // 옛 곡 격자
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    clock.perf = 12_345;
    game.dispatch({ type: 'completeSong' });
    starts.length = 0;
    played.length = 0;
    clock.perf += TICK_MS; // 스케줄러는 최대 한 tick 늦게 돈다
    sched.tick();
    expect(starts[0]).toBe(0);
    expect(played[0]?.ctxTime).toBeCloseTo(game.getSnapshot().beatOriginMs / 1000, 9);
  });

  it('곡이 바뀐 직후(기준점 전)의 탭·step은 던지지 않고 음수 마디에 녹음하지 않는다', () => {
    const storage = memoryStorage();
    const s = initialState();
    saveGame(storage, { ...s, songsCompleted: 3 }, 1_000_000); // 루퍼 열림
    const { game, clock } = setup(storage, 1_000_000);
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    clock.perf = 12_345;
    game.dispatch({ type: 'completeSong' });
    // 바로 누르고, 1초 가까이 이른 입력 시각(새 격자의 박 -1)도 준다
    expect(() => game.dispatch({ type: 'tap', atMs: clock.perf - 900 })).not.toThrow();
    expect(game.getSnapshot().state.looper.bar).toBe(0);
    expect(() => game.dispatch({ type: 'tap' })).not.toThrow();
    const lp = game.getSnapshot().state.looper;
    // 두 클릭 모두 마디 0에 녹음된다(앞 클릭이 다른 마디로 갈라져 loop로 올라가지 않는다)
    expect(lp.bar).toBe(0);
    expect(lp.taking).toHaveLength(2);
    expect(lp.loop).toEqual([]);
    clock.perf += 10;
    expect(() => game.step()).not.toThrow();
    expect(game.getSnapshot().state.looper.bar).toBe(0);
  });
});
