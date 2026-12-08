import { describe, expect, it } from 'vitest';
import { fakeContext, type FakeNode } from '../../test/fakeAudio';
import type { Part } from '../jam/types';
import { createMixer, PART_GAIN, PART_LOWPASS_HZ, REVERB_SEC, REVERB_SEND } from './mixer';

const PARTS: Part[] = ['drums', 'bass', 'rhythm', 'keys', 'lead', 'tap'];

describe('믹서 상수', () => {
  it('모든 파트에 값이 있다', () => {
    for (const p of PARTS) {
      expect(PART_GAIN[p]).toBeGreaterThan(0);
      expect(PART_LOWPASS_HZ[p]).toBeGreaterThan(0);
    }
  });
  it('리드·리듬 로우패스가 드럼보다 낮다', () => {
    expect(PART_LOWPASS_HZ.lead).toBeLessThan(PART_LOWPASS_HZ.drums);
    expect(PART_LOWPASS_HZ.rhythm).toBeLessThan(PART_LOWPASS_HZ.drums);
  });
  it('파트 게인은 모두 1 이하', () => {
    for (const p of PARTS) expect(PART_GAIN[p]).toBeLessThanOrEqual(1);
  });
});

const masterOf = (ctx: ReturnType<typeof fakeContext>) =>
  ctx.ofKind('gain').find((g) => g.connected.includes(ctx.destination)) as FakeNode;

describe('createMixer (가짜 컨텍스트)', () => {
  it('만들어지고 파트마다 입력이 있다', () => {
    const ctx = fakeContext();
    const m = createMixer(ctx);
    for (const p of PARTS) expect(m.input(p)).toBeDefined();
    expect(ctx.ofKind('convolver')).toHaveLength(1);
    expect(ctx.ofKind('compressor')).toHaveLength(2);
  });
  it('리버브 임펄스는 한 번, 스테레오, 길이 REVERB_SEC, 뒤로 갈수록 작다', () => {
    const ctx = fakeContext();
    createMixer(ctx);
    expect(ctx.buffers).toHaveLength(1);
    const b = ctx.buffers[0];
    expect(b.channels).toBe(2);
    expect(b.length).toBe(Math.floor(REVERB_SEC * ctx.sampleRate));
    const rms = (a: Float32Array, from: number, to: number) => Math.sqrt(a.slice(from, to).reduce((s, x) => s + x * x, 0) / (to - from));
    expect(rms(b.data[0], b.length - 4800, b.length)).toBeLessThan(rms(b.data[0], 0, 4800));
    expect(REVERB_SEND).toBeGreaterThan(0);
  });
  it('마스터 게인이 destination에 이어진다', () => {
    const ctx = fakeContext();
    createMixer(ctx);
    const master = masterOf(ctx);
    expect(master).toBeDefined();
    expect(master.connected).toContain(ctx.destination);
  });
  it('setVolume은 0.05초 램프, 음소거는 목표 0, 해제하면 볼륨으로', () => {
    const ctx = fakeContext();
    const m = createMixer(ctx);
    const master = masterOf(ctx);
    ctx.currentTime = 10;
    m.setVolume(0.4);
    let last = master.gain.calls.filter((c) => c.fn === 'linear').at(-1)!;
    expect(last.value).toBeCloseTo(0.4);
    expect(last.time).toBeCloseTo(10.05);
    m.setMuted(true);
    last = master.gain.calls.filter((c) => c.fn === 'linear').at(-1)!;
    expect(last.value).toBe(0);
    m.setVolume(0.8); // 음소거 중에는 0 유지
    last = master.gain.calls.filter((c) => c.fn === 'linear').at(-1)!;
    expect(last.value).toBe(0);
    m.setMuted(false);
    last = master.gain.calls.filter((c) => c.fn === 'linear').at(-1)!;
    expect(last.value).toBeCloseTo(0.8);
  });
  it('setGenreGain은 0.03초 시정수로 부드럽게 바꾼다(atTime 없으면 지금)', () => {
    const ctx = fakeContext();
    const m = createMixer(ctx);
    ctx.currentTime = 4;
    m.setGenreGain(0.7);
    m.setGenreGain(0.9, 6);
    const calls = ctx.ofKind('gain').flatMap((g) => g.gain.calls.filter((c) => c.fn === 'target'));
    expect(calls).toEqual([
      { fn: 'target', value: 0.7, time: 4, tc: 0.03 },
      { fn: 'target', value: 0.9, time: 6, tc: 0.03 },
    ]);
  });
  it('그래프: 모든 파트 입력이 로우패스를 거쳐 destination에 닿고, 리버브 경로도 닿는다', () => {
    const ctx = fakeContext();
    const m = createMixer(ctx);
    const reach = (from: FakeNode, to: unknown): boolean => {
      const seen = new Set<FakeNode>();
      const walk = (n: FakeNode): boolean => {
        if (n === to) return true;
        if (seen.has(n)) return false;
        seen.add(n);
        return (n.connected as FakeNode[]).some(walk);
      };
      return walk(from);
    };
    const convolver = ctx.ofKind('convolver')[0];
    for (const p of PARTS) {
      const input = m.input(p) as unknown as FakeNode;
      expect(reach(input, ctx.destination), p).toBe(true);
      const lp = (input.connected as FakeNode[]).find((n) => n.kind === 'biquad');
      expect(lp, `${p} 로우패스`).toBeDefined();
      expect(reach(lp!, ctx.destination)).toBe(true);
      expect(reach(lp!, convolver)).toBe(true); // 센드 → 리버브
    }
    expect(reach(convolver, ctx.destination)).toBe(true);
  });
});
