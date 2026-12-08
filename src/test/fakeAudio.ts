/** 테스트용 가짜 AudioContext. jsdom에는 WebAudio가 없어서, 만든 노드와 파라미터 호출을 기록만 한다 */
export interface ParamCall { fn: string; value: number; time: number; tc?: number }

export class FakeParam {
  value: number;
  calls: ParamCall[] = [];
  constructor(v = 0) { this.value = v; }
  setValueAtTime(value: number, time: number) { this.calls.push({ fn: 'set', value, time }); return this; }
  linearRampToValueAtTime(value: number, time: number) { this.calls.push({ fn: 'linear', value, time }); return this; }
  exponentialRampToValueAtTime(value: number, time: number) { this.calls.push({ fn: 'exp', value, time }); return this; }
  setTargetAtTime(value: number, time: number, tc?: number) { this.calls.push({ fn: 'target', value, time, tc }); return this; }
  cancelScheduledValues(time: number) { this.calls.push({ fn: 'cancel', value: 0, time }); return this; }
}

export class FakeNode {
  connected: unknown[] = [];
  disconnected = false;
  starts: number[] = [];
  startOffsets: (number | undefined)[] = [];
  stops: number[] = [];
  onended: (() => void) | null = null;
  gain = new FakeParam(1);
  frequency = new FakeParam(440);
  Q = new FakeParam(1);
  detune = new FakeParam(0);
  threshold = new FakeParam(0);
  knee = new FakeParam(0);
  ratio = new FakeParam(0);
  attack = new FakeParam(0);
  release = new FakeParam(0);
  type = '';
  buffer: unknown = null;
  loop = false;
  constructor(public kind: string, private ctx: FakeContext) {}
  connect(n: unknown) { this.connected.push(n); return n; }
  disconnect() { this.disconnected = true; }
  start(t?: number, offset?: number) { this.starts.push(t ?? this.ctx.currentTime); this.startOffsets.push(offset); }
  /** 인자 없이 부르면 "지금" 끄기 */
  stop(t?: number) { this.stops.push(t ?? this.ctx.currentTime); }
}

export class FakeContext {
  currentTime = 0;
  sampleRate = 48000;
  destination = new FakeNode('destination', this);
  created: FakeNode[] = [];
  buffers: { channels: number; length: number; data: Float32Array[] }[] = [];
  private make(kind: string) {
    const n = new FakeNode(kind, this);
    this.created.push(n);
    return n;
  }
  createGain() { return this.make('gain'); }
  createBiquadFilter() { return this.make('biquad'); }
  createConvolver() { return this.make('convolver'); }
  createDynamicsCompressor() { return this.make('compressor'); }
  createOscillator() { return this.make('osc'); }
  createBufferSource() { return this.make('bufsrc'); }
  createBuffer(channels: number, length: number, _rate: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    this.buffers.push({ channels, length, data });
    return { numberOfChannels: channels, length, getChannelData: (i: number) => data[i] };
  }
  ofKind(kind: string) { return this.created.filter((n) => n.kind === kind); }
}

export function fakeContext(): FakeContext & AudioContext {
  return new FakeContext() as unknown as FakeContext & AudioContext;
}
