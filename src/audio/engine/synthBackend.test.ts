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

  it('stopAll은 살아 있는 소스를 모두 끄고 목록을 비운다', () => {
    const { ctx, backend } = setup();
    backend.play([note('bass', 40, false), note('drums', 36, true), note('lead', 70, false)]);
    const src = sources(ctx);
    ctx.currentTime = 5.1;
    backend.stopAll();
    for (const s of src) expect(s.stops.at(-1)).toBe(5.1);
    const before = src.map((s) => s.stops.length);
    backend.stopAll(); // 비었으니 더 끄지 않는다
    expect(src.map((s) => s.stops.length)).toEqual(before);
  });

  it('끝난 소스는 onended에서 목록에서 빠진다', () => {
    const { ctx, backend } = setup();
    backend.play([note('bass', 40, false)]);
    for (const s of sources(ctx)) s.onended?.();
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
});
