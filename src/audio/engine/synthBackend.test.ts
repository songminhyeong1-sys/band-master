import { describe, expect, it } from 'vitest';
import { GENRES } from '../../content/genres';
import { fakeContext, type FakeNode } from '../../test/fakeAudio';
import type { Part } from '../jam/types';
import type { Mixer } from './mixer';
import { createSynthBackend } from './synthBackend';
import type { ScheduledNote } from './scheduler';

function setup() {
  const ctx = fakeContext();
  const sinks = new Map<Part, FakeNode>();
  const mixer: Mixer = {
    input: (p) => {
      if (!sinks.has(p)) sinks.set(p, ctx.createGain() as unknown as FakeNode);
      return sinks.get(p) as unknown as AudioNode;
    },
    setVolume() {}, setMuted() {}, setGenreGain() {},
  };
  const base = ctx.created.length;
  const backend = createSynthBackend(ctx, mixer);
  return { ctx, backend, sinks, base };
}
const note = (part: Part, midi: number, drum: boolean, vel = 0.8, ctxTime = 5): ScheduledNote => ({ part, ctxTime, durSec: 0.4, midi, vel, drum });
const sources = (ctx: ReturnType<typeof fakeContext>) => [...ctx.ofKind('osc'), ...ctx.ofKind('bufsrc')];

describe('synthBackend', () => {
  it('종류는 synth, setGenre는 던지지 않는다', () => {
    const { backend } = setup();
    expect(backend.kind).toBe('synth');
    expect(() => backend.setGenre(GENRES.rock, 0)).not.toThrow();
  });

  it('파트마다 음 하나씩 → 소스가 ctxTime에 시작한다', () => {
    const notes: ScheduledNote[] = [
      note('drums', 36, true), note('drums', 38, true), note('drums', 42, true), note('drums', 49, true), note('drums', 45, true),
      note('bass', 40, false), note('rhythm', 52, false), note('keys', 60, false), note('lead', 72, false), note('tap', 76, false), note('tap', 37, true),
    ];
    for (const n of notes) {
      const { ctx, backend, sinks } = setup();
      backend.play([n]);
      const src = sources(ctx);
      expect(src.length, `${n.part}/${n.midi}`).toBeGreaterThan(0);
      for (const s of src) {
        expect(s.starts).toEqual([5]);
        expect(s.stops.length).toBe(1);
        expect(s.stops[0]).toBeGreaterThan(5);
      }
      expect(sinks.has(n.part)).toBe(true);
    }
  });

  it('stopAll: 울리는 소리는 setTargetAtTime(0)으로 줄이고 now+0.05에 멈춘다', () => {
    const { ctx, backend } = setup();
    backend.play([note('bass', 40, false), note('drums', 36, true), note('lead', 70, false)]);
    const src = sources(ctx);
    ctx.currentTime = 5.1;
    backend.stopAll();
    for (const s of src) expect(s.stops.at(-1)).toBeCloseTo(5.15);
    const envs = ctx.ofKind('gain').filter((g) => g.gain.calls.some((c) => c.fn === 'target'));
    expect(envs.length).toBeGreaterThan(0);
    for (const e of envs) {
      const calls = e.gain.calls;
      const i = calls.findIndex((c) => c.fn === 'cancel');
      expect(calls[i].time).toBe(5.1);
      expect(calls[i + 1]).toMatchObject({ fn: 'set', time: 5.1 });
      expect(calls[i + 2]).toMatchObject({ fn: 'target', value: 0, time: 5.1, tc: 0.01 });
    }
    const before = src.map((s) => s.stops.length);
    backend.stopAll(); // 비었으니 더 끄지 않는다
    expect(src.map((s) => s.stops.length)).toEqual(before);
  });

  it('stopAll: 아직 시작 전인 소리는 바로 멈춘다', () => {
    const { ctx, backend } = setup();
    backend.play([note('bass', 40, false, 0.8, 8)]);
    ctx.currentTime = 5;
    backend.stopAll();
    for (const s of sources(ctx)) expect(s.stops.at(-1)).toBe(5);
  });

  it('끝난 소스는 onended에서 목록에서 빠진다', () => {
    const { ctx, backend } = setup();
    backend.play([note('bass', 40, false)]);
    for (const s of sources(ctx)) s.onended?.();
    expect(sources(ctx).every((s) => s.disconnected)).toBe(true);
    const before = sources(ctx).map((s) => s.stops.length);
    backend.stopAll();
    expect(sources(ctx).map((s) => s.stops.length)).toEqual(before);
  });

  it('세기 → 게인은 vel²', () => {
    const { ctx, backend } = setup();
    backend.play([note('bass', 40, false, 0.5)]);
    // 믹서 입력 게인(sinks)을 뺀 음 게인의 최댓값
    const peaks = ctx.ofKind('gain').flatMap((g) => g.gain.calls.map((c) => c.value));
    expect(Math.max(...peaks)).toBeCloseTo(0.25);
  });

  it('지수 램프는 0을 목표로 삼지 않는다', () => {
    const { ctx, backend } = setup();
    const all: ScheduledNote[] = [36, 37, 38, 42, 45, 46, 48, 49, 51].map((m) => note('drums', m, true));
    for (const [part, midi] of [['bass', 40], ['rhythm', 52], ['keys', 60], ['lead', 72], ['tap', 76]] as const) all.push(note(part, midi, false));
    backend.play(all);
    backend.play([note('bass', 40, false, 0)]); // 무음 세기도
    const exps = ctx.created.flatMap((n) => [n.gain, n.frequency].flatMap((p) => p.calls.filter((c) => c.fn === 'exp')));
    expect(exps.length).toBeGreaterThan(0);
    for (const c of exps) expect(c.value).toBeGreaterThan(0);
  });

  it('잡음은 버퍼 안의 무작위 위치에서 시작하고 끝까지 버퍼에 들어간다', () => {
    const { ctx, backend } = setup();
    const offs = new Set<number>();
    for (let i = 0; i < 20; i++) backend.play([note('drums', 49, true)]); // decay 1초 — 가장 김
    for (const s of ctx.ofKind('bufsrc')) {
      const o = s.startOffsets[0]!;
      expect(o).toBeGreaterThanOrEqual(0);
      expect(o + 1.0 + 0.02).toBeLessThanOrEqual(2);
      offs.add(o);
    }
    expect(offs.size).toBeGreaterThan(1);
  });

  it('짧은 음은 sustain 쪽으로 min(decay, hold)만큼 내려간 레벨에서 릴리스한다', () => {
    const { ctx, backend } = setup();
    // keys: attack 0.02, decay 0.2, sustain 0.7. durSec 0.1 → hold 0.1, 감쇠 0.08초
    backend.play([{ part: 'keys', ctxTime: 5, durSec: 0.1, midi: 60, vel: 1, drum: false }]);
    const env = ctx.ofKind('gain').find((g) => g.gain.calls.some((c) => c.fn === 'exp'))!;
    const sets = env.gain.calls.filter((c) => c.fn === 'set');
    const atEnd = sets.at(-1)!;
    expect(atEnd.time).toBeCloseTo(5.1);
    // 1 → 0.7, 0.2초에 걸쳐 0.08초만 → 1 - 0.3*0.4 = 0.88
    expect(atEnd.value).toBeCloseTo(0.88);
    // 긴 음은 sustain에서 릴리스
    const { ctx: c2, backend: b2 } = setup();
    b2.play([{ part: 'keys', ctxTime: 5, durSec: 1, midi: 60, vel: 1, drum: false }]);
    const env2 = c2.ofKind('gain').find((g) => g.gain.calls.some((c) => c.fn === 'exp'))!;
    expect(env2.gain.calls.filter((c) => c.fn === 'set').at(-1)!.value).toBeCloseTo(0.7);
  });

  const allNotes = (): ScheduledNote[] => {
    const a: ScheduledNote[] = [36, 37, 38, 42, 45, 46, 48, 49, 51].map((m) => note('drums', m, true));
    for (const [part, midi] of [['bass', 40], ['rhythm', 52], ['keys', 60], ['lead', 72], ['tap', 76]] as const) {
      a.push(note(part, midi, false));
      a.push({ ...note(part, midi, false), durSec: 0.03 }); // 아주 짧은 음
    }
    return a;
  };

  it('모든 AudioParam의 자동화 시각은 줄어들지 않는다', () => {
    const { ctx, backend } = setup();
    backend.play(allNotes());
    for (const n of ctx.created) {
      for (const p of [n.gain, n.frequency, n.Q, n.detune]) {
        const times = p.calls.filter((c) => c.fn !== 'cancel').map((c) => c.time);
        for (let i = 1; i < times.length; i++) expect(times[i], n.kind).toBeGreaterThanOrEqual(times[i - 1]);
      }
    }
  });

  it('소스의 stop 시각은 연결된 엔벨로프의 마지막 이벤트 이후', () => {
    const { ctx, backend } = setup();
    backend.play(allNotes());
    const lastEvent = (n: FakeNode): number => Math.max(...[n.gain, n.frequency].flatMap((p) => p.calls.map((c) => c.time)), 0);
    // 소스에서 도달 가능한 모든 노드의 마지막 이벤트 ≤ stop
    for (const s of sources(ctx)) {
      const seen = new Set<FakeNode>();
      const walk = (n: FakeNode) => {
        if (seen.has(n)) return;
        seen.add(n);
        (n.connected as FakeNode[]).forEach(walk);
      };
      walk(s);
      for (const n of seen) expect(s.stops[0], `${s.kind}→${n.kind}`).toBeGreaterThanOrEqual(lastEvent(n));
    }
  });

  it('모든 소리는 체인을 거쳐 mixer.input(part)이 돌려준 노드에 닿는다', () => {
    for (const n of allNotes()) {
      const { ctx, backend, sinks } = setup();
      backend.play([n]);
      const sink = sinks.get(n.part)!;
      for (const s of sources(ctx)) {
        const seen = new Set<FakeNode>();
        const walk = (x: FakeNode): boolean => {
          if (x === sink) return true;
          if (seen.has(x)) return false;
          seen.add(x);
          return (x.connected as FakeNode[]).some(walk);
        };
        expect(walk(s), `${n.part}/${n.midi}/${s.kind}`).toBe(true);
      }
    }
  });
});
