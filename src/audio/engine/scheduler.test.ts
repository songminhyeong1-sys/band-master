import { afterEach, describe, expect, it, vi } from 'vitest';
import { barsDue, HIDDEN_LOOKAHEAD_MS, JamScheduler, type ScheduledNote } from './scheduler';

const g = { originMs: 0, bpm: 120, meter: 4 }; // 마디 2000ms

describe('barsDue', () => {
  it('처음: 이미 시작한 마디는 건너뛰고 다음 마디', () => {
    expect(barsDue(500, g, null, 250)).toEqual([]);
    expect(barsDue(1800, g, null, 250)).toEqual([1]);
  });
  it('이어서: 예약한 다음 마디만', () => {
    expect(barsDue(3800, g, 1, 250)).toEqual([2]);
    expect(barsDue(3800, g, 2, 250)).toEqual([]);
  });
  it('오래 멈췄다 돌아오면 지난 마디는 건너뛴다', () => {
    expect(barsDue(9900, g, 1, 250)).toEqual([5]);
  });
  it('숨김 상태 미리 예약(1500ms)이면 1.2초 앞 마디도 포함', () => {
    expect(barsDue(800, g, null, 250)).toEqual([]);
    expect(barsDue(800, g, null, HIDDEN_LOOKAHEAD_MS)).toEqual([1]);
  });
  it('긴 미리 예약은 여러 마디를 오름차순으로', () => {
    expect(barsDue(100, g, null, 4500)).toEqual([1, 2]);
  });
});

describe('JamScheduler', () => {
  function setup(opts: { beat?: number; offsetSec?: number; lookaheadMs?: () => number } = {}) {
    const clock = { now: 1800 };
    const played: ScheduledNote[][] = [];
    const starts: number[] = [];
    let grid = { ...g };
    const s = new JamScheduler({
      perfNow: () => clock.now,
      anchor: () => ({ ctxTime: clock.now / 1000, perfMs: clock.now, latencySec: 0 }),
      grid: () => grid,
      render: () => [{ part: 'drums', beat: opts.beat ?? 1, dur: 0.5, midi: 36, vel: 0.8, drum: true, offsetSec: opts.offsetSec ?? 0 }],
      play: (n) => played.push(n),
      onBarStart: (bar) => starts.push(bar),
      lookaheadMs: opts.lookaheadMs,
    });
    return { s, clock, played, starts, setGrid: (x: typeof g) => (grid = x) };
  }
  afterEach(() => vi.useRealTimers());

  it('마디 1을 예약: 1박 = 2.5초, 길이 0.25초', () => {
    const { s, played, starts } = setup();
    s.tick();
    expect(starts).toEqual([1]);
    expect(played[0][0].ctxTime).toBeCloseTo(2.5);
    expect(played[0][0].durSec).toBeCloseTo(0.25);
  });
  it('같은 마디를 두 번 예약하지 않는다', () => {
    const { s, played } = setup();
    s.tick();
    s.tick();
    expect(played.length).toBe(1);
  });
  it('격자가 바뀌면 새로 시작', () => {
    const { s, clock, starts, setGrid } = setup();
    s.tick();
    setGrid({ originMs: 3000, bpm: 90, meter: 4 });
    clock.now = 3000 + 2666.67 - 100;
    s.tick();
    expect(starts).toEqual([1, 1]);
  });
  it('lookaheadMs 훅이 1500이면 1.2초 앞 마디를 예약한다', () => {
    const base = setup();
    base.clock.now = 800;
    base.s.tick();
    expect(base.starts).toEqual([]);
    const wide = setup({ lookaheadMs: () => 1500 });
    wide.clock.now = 800;
    wide.s.tick();
    expect(wide.starts).toEqual([1]);
  });
  it('이미 지난 시각의 음은 버리고, 음이 없으면 play를 부르지 않는다', () => {
    // 마디 1 시작 = 2000ms, now = 1800. beat 0에 offset -0.5초 → 1.5초 < 지금 1.8초 → 버림
    const { s, played, starts } = setup({ beat: 0, offsetSec: -0.5 });
    s.tick();
    expect(starts).toEqual([1]);
    expect(played.length).toBe(0);
  });
  it('start는 중복 호출해도 한 번만 돌고 stop하면 멈춘다', () => {
    vi.useFakeTimers();
    const { s, clock } = setup();
    let ticks = 0;
    const orig = s.tick.bind(s);
    s.tick = () => { ticks++; orig(); };
    s.start();
    s.start();
    clock.now = 1800;
    vi.advanceTimersByTime(100);
    expect(ticks).toBe(4);
    s.stop();
    vi.advanceTimersByTime(100);
    expect(ticks).toBe(4);
  });
});
