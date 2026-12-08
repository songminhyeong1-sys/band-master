/**
 * 믹서: 파트 → 로우패스 → (드라이 + 리버브 센드) → 장르 게인 → 컴프레서 → 리미터 → 마스터.
 * BGM으로 오래 들어도 찌르지 않게 고음을 깎고 큰 소리를 눌러 둔다.
 */
import type { Part } from '../jam/types';

export const PART_GAIN: Record<Part, number> = { drums: 0.8, bass: 0.8, rhythm: 0.55, keys: 0.5, lead: 0.45, tap: 0.4 };
export const PART_LOWPASS_HZ: Record<Part, number> = { drums: 9000, bass: 2500, rhythm: 3500, keys: 5000, lead: 3200, tap: 4000 };
export const REVERB_SEND = 0.18;
export const REVERB_SEC = 1.8;
const VOLUME_RAMP_SEC = 0.05;
const DEFAULT_VOLUME = 0.6;
const GENRE_TC_SEC = 0.03;

export interface Mixer {
  /** 파트 입력(백엔드가 여기에 잇는다) */
  input(part: Part): AudioNode;
  /** 0~1 */
  setVolume(v: number): void;
  setMuted(m: boolean): void;
  /** 장르 게인을 0.03초 시정수로 부드럽게 바꾼다. atTime은 오디오 시각(없으면 지금) */
  setGenreGain(g: number, atTime?: number): void;
}

const PARTS = Object.keys(PART_GAIN) as Part[];

/** 리버브 임펄스: 양 채널 흰 잡음 × exp(−t·6/REVERB_SEC) */
function makeImpulse(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(REVERB_SEC * ctx.sampleRate);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate;
      d[i] = (Math.random() * 2 - 1) * Math.exp((-t * 6) / REVERB_SEC);
    }
  }
  return buf;
}

export function createMixer(ctx: AudioContext): Mixer {
  const dry = ctx.createGain();
  const reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx);
  const genre = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 6;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.1;
  const master = ctx.createGain();

  dry.connect(genre);
  reverb.connect(genre);
  genre.connect(comp);
  comp.connect(limiter);
  limiter.connect(master);
  master.connect(ctx.destination);

  const inputs = new Map<Part, GainNode>();
  for (const p of PARTS) {
    const g = ctx.createGain();
    g.gain.value = PART_GAIN[p];
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = PART_LOWPASS_HZ[p];
    lp.Q.value = 0.7;
    const send = ctx.createGain();
    send.gain.value = REVERB_SEND;
    g.connect(lp);
    lp.connect(dry);
    lp.connect(send);
    send.connect(reverb);
    inputs.set(p, g);
  }

  let volume = DEFAULT_VOLUME;
  let muted = false;
  master.gain.value = volume;
  // 볼륨·음소거 바꿀 때 0.05초 램프(딸깍 소리 방지)
  const apply = () => {
    const now = ctx.currentTime;
    const target = muted ? 0 : volume;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(target, now + VOLUME_RAMP_SEC);
  };

  return {
    input: (part) => inputs.get(part)!,
    setVolume(v) {
      volume = Math.min(1, Math.max(0, v));
      apply();
    },
    setMuted(m) {
      muted = m;
      apply();
    },
    setGenreGain(g, atTime) {
      genre.gain.setTargetAtTime(g, atTime ?? ctx.currentTime, GENRE_TC_SEC);
    },
  };
}
