/**
 * WebAudio 신스 백엔드. SF2를 받는 동안(또는 실패했을 때) 쓰는 가벼운 소리.
 * 오래 들어도 찌르지 않게 어택을 부드럽게, 톱니파는 로우패스로 깎는다.
 * 세기 → 게인 = vel². 지수 램프는 0을 목표로 못 쓰므로 FLOOR(0.0001)로 간다.
 */
import type { Part } from '../jam/types';
import type { Backend } from './backend';
import type { Mixer } from './mixer';
import type { ScheduledNote } from './scheduler';

const FLOOR = 0.0001;
const RELEASE_SEC = 0.15;
const END_PAD = 0.02;

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export function createSynthBackend(ctx: AudioContext, mixer: Mixer): Backend {
  // 잡음 버퍼는 한 번 만들어 재사용
  const noiseLen = ctx.sampleRate * 2;
  const noise = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1;

  const live = new Set<AudioScheduledSourceNode>();
  const track = (s: AudioScheduledSourceNode) => {
    live.add(s);
    s.onended = () => {
      live.delete(s);
    };
  };

  /** 타악 게인: peak에서 decay초 동안 FLOOR까지 지수로 줄어든다 */
  function percGain(t: number, peak: number, decay: number, out: AudioNode): GainNode {
    const g = ctx.createGain();
    const p = Math.max(peak, FLOOR);
    g.gain.setValueAtTime(p, t);
    g.gain.exponentialRampToValueAtTime(FLOOR, t + decay);
    g.connect(out);
    return g;
  }

  function noiseHit(t: number, peak: number, decay: number, out: AudioNode, filters: [BiquadFilterType, number][]) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    let node: AudioNode = src;
    for (const [type, hz] of filters) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      node.connect(f);
      node = f;
    }
    node.connect(percGain(t, peak, decay, out));
    track(src);
    src.start(t);
    src.stop(t + decay + END_PAD);
  }

  function sineHit(t: number, peak: number, fromHz: number, toHz: number, sweep: number, decay: number, out: AudioNode) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fromHz, t);
    osc.frequency.exponentialRampToValueAtTime(toHz, t + sweep);
    osc.connect(percGain(t, peak, decay, out));
    track(osc);
    osc.start(t);
    osc.stop(t + decay + END_PAD);
  }

  function drum(n: ScheduledNote, out: AudioNode) {
    const t = n.ctxTime;
    const peak = n.vel * n.vel;
    switch (n.midi) {
      case 36: return sineHit(t, peak, 120, 45, 0.12, 0.3, out);
      case 38: return noiseHit(t, peak, 0.15, out, [['bandpass', 1800]]);
      case 37: return noiseHit(t, peak * 0.6, 0.05, out, [['bandpass', 1800]]);
      case 45: return sineHit(t, peak, 110 * 1.5, 110, 0.15, 0.25, out);
      case 48: return sineHit(t, peak, 160 * 1.5, 160, 0.15, 0.25, out);
      case 46: return noiseHit(t, peak, 0.3, out, [['highpass', 6000], ['lowpass', 9000]]);
      case 51: return noiseHit(t, peak, 0.4, out, [['highpass', 6000], ['lowpass', 9000]]);
      case 49: return noiseHit(t, peak, 1.0, out, [['highpass', 6000], ['lowpass', 9000]]);
      default: return noiseHit(t, peak, 0.05, out, [['highpass', 6000], ['lowpass', 9000]]); // 42 하이햇 등
    }
  }

  interface Voice { wave: OscillatorType; lowpass: number | null; attack: number; decay: number; sustain: number; octave: boolean }
  const VOICE: Record<Part, Voice> = {
    drums: { wave: 'sine', lowpass: null, attack: 0.01, decay: 0.2, sustain: 0.5, octave: false }, // 쓰이지 않음
    bass: { wave: 'triangle', lowpass: 900, attack: 0.01, decay: 0.2, sustain: 0.8, octave: false },
    rhythm: { wave: 'sawtooth', lowpass: 1800, attack: 0.01, decay: 0.2, sustain: 0.5, octave: false },
    lead: { wave: 'sawtooth', lowpass: 2200, attack: 0.01, decay: 0.2, sustain: 0.5, octave: false },
    keys: { wave: 'triangle', lowpass: null, attack: 0.02, decay: 0.2, sustain: 0.7, octave: true },
    tap: { wave: 'triangle', lowpass: null, attack: 0.02, decay: 0.2, sustain: 0.7, octave: true },
  };

  function pitched(n: ScheduledNote, out: AudioNode) {
    const v = VOICE[n.part];
    const t = n.ctxTime;
    const peak = Math.max(n.vel * n.vel, FLOOR);
    const hold = Math.max(n.durSec, v.attack + 0.001);
    const end = t + hold;

    const env = ctx.createGain();
    env.gain.setValueAtTime(FLOOR, t);
    env.gain.linearRampToValueAtTime(peak, t + v.attack);
    let level = peak;
    if (v.attack + v.decay <= hold) {
      level = Math.max(peak * v.sustain, FLOOR);
      env.gain.linearRampToValueAtTime(level, t + v.attack + v.decay);
    }
    env.gain.setValueAtTime(level, end);
    env.gain.exponentialRampToValueAtTime(FLOOR, end + RELEASE_SEC);

    let sink: AudioNode = env;
    if (v.lowpass !== null) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = v.lowpass;
      f.connect(env);
      sink = f;
    }
    env.connect(out);

    const stopAt = end + RELEASE_SEC + END_PAD;
    const osc = ctx.createOscillator();
    osc.type = v.wave;
    osc.frequency.value = midiHz(n.midi);
    osc.connect(sink);
    track(osc);
    osc.start(t);
    osc.stop(stopAt);
    if (v.octave) {
      const up = ctx.createOscillator();
      up.type = 'sine';
      up.frequency.value = midiHz(n.midi + 12);
      const ug = ctx.createGain();
      ug.gain.value = 0.3;
      up.connect(ug);
      ug.connect(sink);
      track(up);
      up.start(t);
      up.stop(stopAt);
    }
  }

  return {
    kind: 'synth',
    setGenre() {
      // 신스는 장르별 프로그램이 없다
    },
    play(notes) {
      for (const n of notes) {
        const out = mixer.input(n.part);
        if (n.drum) drum(n, out);
        else pitched(n, out);
      }
    },
    stopAll() {
      for (const s of live) {
        try {
          s.stop();
        } catch {
          // 이미 끝난 소스
        }
      }
      live.clear();
    },
  };
}
