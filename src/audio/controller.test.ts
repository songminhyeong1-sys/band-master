import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GENRES } from '../content/genres';
import { Game } from '../ui/game';
import { memoryStorage } from '../test/memoryStorage';
import type { Backend } from './engine/backend';
import type { Mixer } from './engine/mixer';
import type { ScheduledNote } from './engine/scheduler';
import { AUDIO_KEY } from './settings';
import { AudioController, type AudioDeps } from './controller';

/** 가짜 ctx: 시각은 (가짜) performance.now에서 나온다 */
function fakeCtx() {
  const listeners = new Set<() => void>();
  return {
    state: 'running' as AudioContextState,
    addEventListener: vi.fn((type: string, fn: () => void) => {
      if (type === 'statechange') listeners.add(fn);
    }),
    removeEventListener: vi.fn((type: string, fn: () => void) => {
      if (type === 'statechange') listeners.delete(fn);
    }),
    /** 테스트용: 상태를 바꾸고 statechange를 낸다 */
    setState(s: AudioContextState) {
      this.state = s;
      for (const fn of [...listeners]) fn();
    },
    get currentTime() {
      return performance.now() / 1000;
    },
    resume: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
    getOutputTimestamp: () => ({ contextTime: performance.now() / 1000, performanceTime: performance.now() }),
  };
}

function fakeMixer() {
  return {
    input: vi.fn(),
    setVolume: vi.fn(),
    setMuted: vi.fn(),
    setGenreGain: vi.fn(),
  } satisfies Mixer;
}

function fakeBackend(kind: 'synth' | 'gm') {
  const notes: ScheduledNote[] = [];
  const setGenre = vi.fn();
  const stopAll = vi.fn();
  const backend: Backend = { kind, setGenre, stopAll, play: (n) => void notes.push(...n) };
  return { backend, notes, setGenre, stopAll };
}

function setup(over: Partial<AudioDeps> = {}) {
  const ctx = fakeCtx();
  const mixer = fakeMixer();
  const synth = fakeBackend('synth');
  const gm = fakeBackend('gm');
  let resolveGm!: () => void;
  let rejectGm!: (e: unknown) => void;
  const ready = new Promise<void>((res, rej) => {
    resolveGm = res;
    rejectGm = rej;
  });
  const storage = memoryStorage();
  const createContext = vi.fn(() => ctx as unknown as AudioContext);
  const deps: AudioDeps = {
    createContext,
    storage,
    perfNow: () => performance.now(),
    createMixer: () => mixer,
    createSynth: () => synth.backend,
    createGm: () => ({ backend: gm.backend, ready }),
    ...over,
  };
  const game = new Game({ perfNow: () => performance.now(), wallNow: () => 1_700_000_000_000, storage: memoryStorage() });
  const audio = new AudioController(game, deps);
  return { ctx, mixer, synth, gm, resolveGm, rejectGm, storage, createContext, game, audio };
}

const beatMs = (game: Game) => 60000 / game.getSnapshot().state.song.bpm;

describe('AudioController', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    vi.advanceTimersByTime(1000);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('unlock 전에는 아무것도 안 만들고, unlock하면 ctx 1개·신스로 시작한다', () => {
    const { audio, createContext, ctx } = setup();
    expect(createContext).not.toHaveBeenCalled();
    expect(audio.started).toBe(false);
    expect(audio.backendKind).toBe('none');
    audio.unlock();
    audio.unlock();
    expect(createContext).toHaveBeenCalledTimes(1);
    expect(audio.started).toBe(true);
    expect(audio.backendKind).toBe('synth');
    expect(ctx.resume).toHaveBeenCalled();
  });

  it('드럼이 있으면 스케줄러 tick에서 신스가 드럼 음을 받는다', () => {
    const { audio, game, synth } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 100 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' });
    audio.unlock();
    vi.advanceTimersByTime(3000);
    expect(synth.notes.some((n) => n.part === 'drums')).toBe(true);
    expect(synth.setGenre).toHaveBeenCalledWith(GENRES.rock, expect.any(Number));
  });

  it('GM이 준비되면 다음 마디부터 GM이 음을 받고 신스는 stopAll하지 않는다', async () => {
    const { audio, game, synth, gm, resolveGm, mixer } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 100 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' });
    audio.unlock();
    vi.advanceTimersByTime(3000);
    const synthCount = synth.notes.length;
    expect(gm.notes).toHaveLength(0);
    resolveGm();
    await Promise.resolve();
    await Promise.resolve();
    vi.advanceTimersByTime(4000);
    expect(audio.backendKind).toBe('gm');
    expect(gm.notes.some((n) => n.part === 'drums')).toBe(true);
    expect(gm.setGenre).toHaveBeenCalledWith(GENRES.rock, expect.any(Number));
    expect(synth.stopAll).not.toHaveBeenCalled();
    expect(synth.notes.length).toBeGreaterThanOrEqual(synthCount);
    expect(mixer.setGenreGain).toHaveBeenCalledWith(GENRES.rock.gain, expect.any(Number));
  });

  it('탭 이벤트는 탭 파트 음을 낸다(정박 2개, 박자 밖 1개)', () => {
    const { audio, game, synth, ctx } = setup();
    audio.unlock();
    game.dispatch({ type: 'tap', atMs: game.getSnapshot().beatOriginMs }); // 정박
    const onBeat = synth.notes.filter((n) => n.part === 'tap');
    expect(onBeat).toHaveLength(2);
    expect(onBeat[0]).toMatchObject({ midi: 37, drum: true, vel: 0.6, durSec: 0.1 });
    expect(onBeat[0].ctxTime).toBeCloseTo(ctx.currentTime + 0.005, 6);
    expect(onBeat[1]).toMatchObject({ drum: false, vel: 0.5, durSec: 0.4 });
    synth.notes.length = 0;
    vi.advanceTimersByTime(beatMs(game) * 1.5); // 박 사이
    game.dispatch({ type: 'tap' });
    const off = synth.notes.filter((n) => n.part === 'tap');
    expect(off).toHaveLength(1);
    expect(off[0]).toMatchObject({ midi: 37, vel: 0.45 });
  });

  it('구매하면 다음 박에 5도음 하나를 낸다', () => {
    const { audio, game, synth } = setup();
    audio.unlock();
    synth.notes.length = 0;
    game.dispatch({ type: 'devAddNotes', amount: 100 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' });
    const tapNotes = synth.notes.filter((n) => n.part === 'tap');
    expect(tapNotes).toHaveLength(1);
    expect(tapNotes[0]).toMatchObject({ vel: 0.3, durSec: 0.5, drum: false });
  });

  it('setMuted(true)는 믹서에 반영하고 설정을 저장하며, 스케줄러는 계속 돈다', () => {
    const { audio, mixer, storage, game, synth } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 100 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' });
    audio.unlock();
    audio.setMuted(true);
    expect(mixer.setMuted).toHaveBeenLastCalledWith(true);
    expect(JSON.parse(storage.getItem(AUDIO_KEY)!).muted).toBe(true);
    expect(audio.settings.muted).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(synth.notes.length).toBeGreaterThan(0);
    audio.setVolume(0.3);
    expect(mixer.setVolume).toHaveBeenLastCalledWith(0.3);
    expect(JSON.parse(storage.getItem(AUDIO_KEY)!).volume).toBe(0.3);
  });

  it('setDevGenre(blues)는 다음 마디에 블루스로 setGenre한다', () => {
    const { audio, synth, mixer } = setup();
    audio.unlock();
    vi.advanceTimersByTime(3000);
    audio.setDevGenre('blues');
    vi.advanceTimersByTime(3000);
    expect(synth.setGenre).toHaveBeenLastCalledWith(GENRES.blues, expect.any(Number));
    expect(mixer.setGenreGain).toHaveBeenLastCalledWith(GENRES.blues.gain, expect.any(Number));
  });

  it('곡 완성은 현재 백엔드를 stopAll하고, 구독자에게 상태 변화를 알리며, dispose는 ctx를 닫는다', () => {
    const { audio, game, synth, ctx } = setup();
    const fn = vi.fn();
    audio.subscribe(fn);
    audio.unlock();
    expect(fn).toHaveBeenCalled();
    expect(audio.getSnapshot()).toMatchObject({ started: true, backendKind: 'synth' });
    vi.advanceTimersByTime(100); // 격자를 한 번 관찰시킨다
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    game.dispatch({ type: 'completeSong' });
    vi.advanceTimersByTime(100); // 격자 변경은 다음 tick에서 감지
    expect(synth.stopAll).toHaveBeenCalledTimes(1);
    audio.dispose();
    expect(ctx.close).toHaveBeenCalled();
    synth.notes.length = 0;
    vi.advanceTimersByTime(5000);
    expect(synth.notes).toHaveLength(0);
  });

  it('ctx가 suspended이면 아무것도 예약하지 않는다', () => {
    const { audio, game, synth, ctx } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 100 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' });
    ctx.state = 'suspended';
    audio.unlock();
    vi.advanceTimersByTime(5000);
    expect(synth.notes).toHaveLength(0);
  });

  it('멈췄다 running으로 돌아오면 stopAll하고 예약을 다시 시작한다(첫 running은 건너뜀)', () => {
    const { audio, game, synth, ctx } = setup();
    game.dispatch({ type: 'devAddNotes', amount: 100 });
    game.dispatch({ type: 'buyInstrument', id: 'drums' });
    ctx.state = 'suspended';
    audio.unlock();
    ctx.setState('running'); // unlock 직후 첫 전환
    expect(synth.stopAll).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3000);
    expect(synth.notes.length).toBeGreaterThan(0);
    ctx.setState('suspended');
    synth.notes.length = 0;
    vi.advanceTimersByTime(3000);
    expect(synth.notes).toHaveLength(0);
    ctx.setState('running');
    expect(synth.stopAll).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3000);
    expect(synth.notes.length).toBeGreaterThan(0);
  });

  it('격자가 바뀌면(onGridChange) stopAll한다', () => {
    const { audio, game, synth } = setup();
    audio.unlock();
    vi.advanceTimersByTime(200);
    expect(synth.stopAll).not.toHaveBeenCalled();
    game.dispatch({ type: 'devAddNotes', amount: 1e30 });
    game.dispatch({ type: 'completeSong' });
    vi.advanceTimersByTime(100);
    expect(synth.stopAll).toHaveBeenCalled();
  });

  it('setGenreGain은 마디 시작 시각을 받는다', () => {
    const { audio, mixer } = setup();
    audio.unlock();
    vi.advanceTimersByTime(3000);
    expect(mixer.setGenreGain).toHaveBeenCalledWith(GENRES.rock.gain, expect.any(Number));
    expect(Number.isFinite(mixer.setGenreGain.mock.calls[0][1])).toBe(true);
  });

  it('dispose는 statechange 리스너를 뗀다', () => {
    const { audio, ctx } = setup();
    audio.unlock();
    audio.dispose();
    expect(ctx.removeEventListener).toHaveBeenCalledWith('statechange', expect.any(Function));
  });

  it('createContext가 던지면 unlock은 던지지 않고 audioFailed가 켜지며, 다시 unlock해도 createContext를 부르지 않는다', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const createContext = vi.fn(() => {
      throw new Error('no audio');
    });
    const { audio } = setup({ createContext });
    expect(() => audio.unlock()).not.toThrow();
    expect(audio.getSnapshot()).toMatchObject({ started: false, backendKind: 'none', audioFailed: true });
    audio.unlock();
    expect(createContext).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('createMixer가 던지면 만든 ctx를 닫고 시작 안 한 상태로 둔다', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { audio, ctx } = setup({
      createMixer: () => {
        throw new Error('mixer');
      },
    });
    expect(() => audio.unlock()).not.toThrow();
    expect(ctx.close).toHaveBeenCalled();
    expect(audio.getSnapshot()).toMatchObject({ started: false, audioFailed: true });
    warn.mockRestore();
  });

  it('효과음에서 백엔드가 던져도 게임 동작은 계속된다', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { audio, game, synth } = setup();
    audio.unlock();
    synth.backend.play = () => {
      throw new Error('play');
    };
    expect(() => game.dispatch({ type: 'tap', atMs: game.getSnapshot().beatOriginMs })).not.toThrow();
    expect(game.getSnapshot().lastTap).not.toBeNull();
    warn.mockRestore();
  });

  it('GM 준비가 실패하면 gmFailed가 켜지고 신스로 계속한다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { audio, rejectGm } = setup();
    audio.unlock();
    expect(audio.getSnapshot().gmFailed).toBe(false);
    rejectGm(new Error('fetch'));
    await Promise.resolve();
    await Promise.resolve();
    vi.advanceTimersByTime(4000);
    expect(audio.getSnapshot()).toMatchObject({ gmFailed: true, backendKind: 'synth' });
    warn.mockRestore();
  });

  it('GM이 오래 걸려도(15초 넘어) 준비되면 다음 마디에 GM으로 바뀐다', async () => {
    const { audio, resolveGm } = setup();
    audio.unlock();
    vi.advanceTimersByTime(30000);
    expect(audio.getSnapshot().gmFailed).toBe(false);
    resolveGm();
    await Promise.resolve();
    await Promise.resolve();
    vi.advanceTimersByTime(4000);
    expect(audio.backendKind).toBe('gm');
  });
});
