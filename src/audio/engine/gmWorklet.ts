/**
 * 잼 "좋은 소리" AudioWorklet — SF2 신스(spessasynth_core)를 오디오 스레드에서 돌린다.
 * 출력 = gmMap GM_PARTS(드럼·라이드·베이스·반주, 노드를 만들 때 processorOptions.outputs로 개수), 출력마다 신스 하나 —
 * 메인 스레드가 출력마다 음량을 맞춰 잼 믹서의 파트 버스에 잇는다.
 * 메인 스레드(gmBackend.ts)가 보내는 것:
 *   { type: 'init', bank }  사운드폰트 바이트(옮겨 줌) → 읽고 { type: 'ready' } / { type: 'error', message }
 *   { type: 'events', events }  절대 오디오 시각이 붙은 이벤트(gmQueue GmEvent) — 블록 안 샘플 자리에서 적용(renderBlock)
 *   { type: 'cancel', handle }  그 잼의 남은 이벤트를 지우고 울리는 음을 끈다(정지)
 * vite가 `?worker&url`로 따로 묶는다 — 앱 코드는 gmQueue만(값 import 없음), 나머지는 spessasynth_core
 */
import { SoundBankLoader, SpessaSynthProcessor } from 'spessasynth_core';
import { GmQueue, renderBlock, type GmEvent } from './gmQueue';

interface WorkletScope {
  sampleRate: number;
  currentTime: number;
  registerProcessor(name: string, ctor: unknown): void;
  AudioWorkletProcessor: new (options?: unknown) => { readonly port: MessagePort };
}
const scope = globalThis as unknown as WorkletScope;

type InMessage = { type: 'init'; bank: ArrayBuffer } | { type: 'events'; events: GmEvent[] } | { type: 'cancel'; handle: number };

class GmProcessor extends scope.AudioWorkletProcessor {
  private synths: SpessaSynthProcessor[] | null = null;
  private readonly outputs: number;
  private readonly queue: GmQueue;

  constructor(options?: { processorOptions?: { outputs?: number } }) {
    super(options);
    this.outputs = options?.processorOptions?.outputs ?? 6;
    this.queue = new GmQueue(this.outputs);
    this.port.onmessage = (e: MessageEvent<InMessage>) => this.onMessage(e.data);
  }

  private onMessage(m: InMessage): void {
    if (m.type === 'init') this.init(m.bank);
    else if (m.type === 'events') this.queue.add(m.events);
    else if (m.type === 'cancel' && this.synths) for (const e of this.queue.cancel(m.handle)) if (this.queue.shouldApply(e)) this.apply(e);
  }

  private init(bytes: ArrayBuffer): void {
    try {
      const bank = SoundBankLoader.fromArrayBuffer(bytes);
      const synths: SpessaSynthProcessor[] = [];
      for (let i = 0; i < this.outputs; i++) {
        const s = new SpessaSynthProcessor(scope.sampleRate, { effectsEnabled: true, eventsEnabled: false, initialTime: scope.currentTime });
        s.soundBankManager.addSoundBank(bank, 'bm');
        synths.push(s);
      }
      this.synths = synths;
      this.port.postMessage({ type: 'ready' });
    } catch (e) {
      this.port.postMessage({ type: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }

  private apply(e: GmEvent): void {
    const s = this.synths?.[e.part];
    if (!s) return;
    switch (e.type) {
      case 'program':
        s.programChange(e.channel, e.a);
        break;
      case 'cc':
        s.controllerChange(e.channel, e.a as Parameters<SpessaSynthProcessor['controllerChange']>[1], e.b);
        break;
      case 'on':
        s.noteOn(e.channel, e.a, e.b);
        break;
      case 'off':
        s.noteOff(e.channel, e.a);
        break;
    }
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const synths = this.synths;
    if (!synths) return true;
    for (let p = 0; p < this.outputs; p++) {
      const out = outputs[p];
      if (!out?.[0]) continue;
      const left = out[0];
      const right = out[1] ?? out[0];
      const synth = synths[p];
      renderBlock(
        this.queue,
        p,
        { process: (l, r, start, count) => synth.process(l, r, start, count), apply: (e) => this.apply(e) },
        left,
        right,
        scope.currentTime,
        scope.sampleRate,
        left.length,
      );
    }
    return true;
  }
}

scope.registerProcessor('bm-gm', GmProcessor);
