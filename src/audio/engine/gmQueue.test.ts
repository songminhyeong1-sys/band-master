import { describe, expect, it } from 'vitest';
import { GmQueue, renderBlock, type GmEvent } from './gmQueue';
import { GENRES } from '../../content/genres';
import { GM_REVERB_SEND, genreSetupEvents, toGmEvents } from './gmMap';

const on = (time: number, id: number, note = 60, handle = 1, part = 0): GmEvent => ({ time, part, handle, type: 'on', channel: 0, a: note, b: 100, id });
const off = (time: number, id: number, note = 60, handle = 1, part = 0): GmEvent => ({ time, part, handle, type: 'off', channel: 0, a: note, b: 0, id });

describe('GmQueue — 워크릿의 예약 큐', () => {
  it('시각 순으로 꺼내고, 같은 시각이면 설정 → 끄기 → 켜기 순', () => {
    const q = new GmQueue(3);
    q.add([on(2, 2), off(1, 1), { time: 1, part: 0, handle: 1, type: 'cc', channel: 0, a: 7, b: 100, id: 0 }, on(1, 3, 62)]);
    q.add([on(0.5, 4)]);
    expect(q.take(0, 1.5).map((e) => [e.time, e.type])).toEqual([
      [0.5, 'on'],
      [1, 'cc'],
      [1, 'off'],
      [1, 'on'],
    ]);
    expect(q.take(0, 1.5)).toEqual([]);
    expect(q.take(0, 3).map((e) => e.time)).toEqual([2]);
    expect(q.size()).toBe(0);
  });

  it('파트마다 따로', () => {
    const q = new GmQueue(3);
    q.add([on(1, 1, 60, 1, 0), on(1, 2, 36, 1, 2)]);
    expect(q.take(1, 5)).toEqual([]);
    expect(q.take(2, 5).map((e) => e.a)).toEqual([36]);
    expect(q.take(0, 5).map((e) => e.a)).toEqual([60]);
  });

  it('cancel: 그 잼의 남은 켜기는 버리고, 남은 끄기는 지금 실행할 목록으로 돌려준다(울리는 음만 끔)', () => {
    const q = new GmQueue(3);
    q.add([on(1, 1), off(3, 1), on(4, 2, 62), off(5, 2, 62), on(4, 3, 64, 2), off(5, 3, 64, 2)]);
    q.take(0, 2); // 1초의 켜기는 이미 울렸다
    const now = q.cancel(1);
    expect(now.map((e) => [e.type, e.a])).toEqual([
      ['off', 60],
      ['off', 62],
    ]);
    // 다른 잼(2)은 그대로
    expect(q.take(0, 10).map((e) => [e.type, e.a, e.handle])).toEqual([
      ['on', 64, 2],
      ['off', 64, 2],
    ]);
  });

  it('같은 음이 겹쳐도 끄기를 모두 실행한다(spessasynth noteOff는 가장 오래된 음 하나만 끔 → 버리면 음이 남음)', () => {
    const q = new GmQueue(1);
    const applied: string[] = [];
    // 앞 음 1~3초, 같은 음이 2초에 다시(흔들기·청크 경계 등)
    q.add([on(1, 1), off(3, 1), on(2, 2), off(4, 2)]);
    for (const e of q.take(0, 10)) if (q.shouldApply(e)) applied.push(`${e.type}${e.id}@${e.time}`);
    expect(applied).toEqual(['on1@1', 'on2@2', 'off1@3', 'off2@4']);
  });

  it('spessasynth처럼 끄기가 같은 음의 가장 오래된 켜진 음을 끄는 신스에서, 겹치는 음이 하나도 남지 않는다', () => {
    const q = new GmQueue(1);
    // 같은 음(60)이 앞 음이 끝나기 전에 계속 다시 켜짐 — 0.9초 길이, 0.5초 간격 20번
    const events: GmEvent[] = [];
    for (let i = 0; i < 20; i++) events.push(on(i * 0.5, i + 1), off(i * 0.5 + 0.9, i + 1));
    q.add(events);
    const ringing: number[] = []; // 켜진 순서(FIFO)
    for (const e of q.take(0, 100)) {
      if (!q.shouldApply(e)) continue;
      if (e.type === 'on') ringing.push(e.id);
      else if (e.type === 'off') ringing.shift();
    }
    expect(ringing).toEqual([]);
  });

  it('정지(cancel)로 켜기가 지워진 음의 끄기는 실행하지 않는다', () => {
    const q = new GmQueue(1);
    q.add([on(1, 1), off(3, 1), on(4, 2), off(5, 2)]);
    for (const e of q.take(0, 2)) q.shouldApply(e); // 1초의 켜기만 울렸다
    const now = q.cancel(1);
    expect(now.filter((e) => q.shouldApply(e)).map((e) => e.id)).toEqual([1]);
  });
});

describe('renderBlock — 블록 안에서 샘플 단위로 이벤트 적용', () => {
  it('이벤트 자리에서 블록을 나눠 렌더한다', () => {
    const q = new GmQueue(1);
    const sr = 1000; // 1 프레임 = 1 ms
    q.add([on(0.0105, 1), off(0.02, 1), on(0.2, 2)]);
    const calls: string[] = [];
    const synth = {
      process: (_l: Float32Array, _r: Float32Array, start: number, count: number) => calls.push(`p${start}+${count}`),
      apply: (e: GmEvent) => calls.push(`${e.type}${e.id}`),
    };
    const l = new Float32Array(128);
    const r = new Float32Array(128);
    renderBlock(q, 0, synth, l, r, 0, sr, 128);
    // 10.5 ms → 11번째 프레임(올림: 그 시각 전에 울리지 않게), 20 ms → 20번째
    expect(calls).toEqual(['p0+11', 'on1', 'p11+9', 'off1', 'p20+108']);
    expect(q.size()).toBe(1);
  });

  it('지난 이벤트는 블록 맨 앞에서, 이벤트가 없으면 한 번에', () => {
    const q = new GmQueue(1);
    q.add([on(0.5, 1)]);
    const calls: string[] = [];
    const synth = {
      process: (_l: Float32Array, _r: Float32Array, start: number, count: number) => calls.push(`p${start}+${count}`),
      apply: (e: GmEvent) => calls.push(`${e.type}${e.id}`),
    };
    const buf = new Float32Array(128);
    renderBlock(q, 0, synth, buf, buf, 1, 1000, 128);
    renderBlock(q, 0, synth, buf, buf, 2, 1000, 128);
    expect(calls).toEqual(['on1', 'p0+128', 'p0+128']);
  });
});

describe('toGmEvents·genreSetupEvents — 음·장르 → 큐 이벤트', () => {
  it('음은 켜기·끄기 짝(같은 id), 출력 번호는 파트 순서', () => {
    let id = 100;
    const evs = toGmEvents(7, [{ part: 'keys', ctxTime: 2, durSec: 0.5, midi: 60, vel: 1, drum: false }], () => ++id);
    expect(evs.map((e) => [e.type, e.time, e.part, e.a, e.b, e.handle])).toEqual([
      ['on', 2, 3, 60, 127, 7],
      ['off', 2.5, 3, 60, 0, 7],
    ]);
    expect(evs[0].id).toBe(evs[1].id);
  });
  it('장르 설정은 파트마다 program·CC7·CC91, 드럼은 채널 9에 킷', () => {
    const evs = genreSetupEvents(7, GENRES.rock, 1.5);
    const drums = evs.filter((e) => e.part === 0);
    expect(drums.map((e) => [e.type, e.channel, e.a, e.b, e.time])).toEqual([
      ['program', 9, 0, 0, 1.5],
      ['cc', 9, 7, 100, 1.5],
      ['cc', 9, 91, GM_REVERB_SEND, 1.5],
    ]);
    expect(evs.find((e) => e.part === 1 && e.type === 'program')?.a).toBe(GENRES.rock.programs.bass);
    expect(evs.find((e) => e.part === 5 && e.type === 'program' && e.channel === 0)?.a).toBe(4);
  });
  it('재즈는 드럼 출력에 재즈 킷(32), 탭의 사이드스틱은 표준 킷', () => {
    const evs = genreSetupEvents(7, GENRES.jazz, 0);
    const drumPrograms = evs.filter((e) => e.part === 0 && e.type === 'program');
    expect(drumPrograms.map((e) => [e.channel, e.a])).toEqual([[9, 32]]);
    expect(evs.find((e) => e.part === 5 && e.type === 'program' && e.channel === 9)?.a).toBe(0);
  });
});
