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
const NOISE_PAD = 0.05;
const STOP_FADE_TC = 0.01;
const STOP_FADE_SEC = 0.05;

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export function createSynthBackend(ctx: AudioContext, mixer: Mixer): Backend {
  // 잡음 버퍼는 한 번 만들어 재사용
  const noiseLen = ctx.sampleRate * 2;
  const noise = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1;

  /** 울리는 소스와 그 엔벨로프 게인, 끝나면 끊을 체인 노드, 시작 시각 */
  interface Live { env: GainNode; nodes: AudioNode[]; start: number }
  const live = new Map<AudioScheduledSourceNode, Live>();
  const track = (s: AudioScheduledSourceNode, env: GainNode, nodes: AudioNode[], start: number) => {
    live.set(s, { env, nodes, start });
    s.onended = () => {
      live.delete(s);
      // 끝난 소리의 노드를 끊어 그래프에 쌓이지 않게 한다
      s.disconnect();
      for (const n of nodes) n.disconnect();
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
    const chain: AudioNode[] = [];
    for (const [type, hz] of filters) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      node.connect(f);
      chain.push(f);
      node = f;
    }
    const env = percGain(t, peak, decay, out);
    node.connect(env);
    track(src, env, [...chain, env], t);
    // 매번 같은 구간이 나지 않게 버퍼 안 무작위 위치에서 시작(끝까지 버퍼에 들어가도록)
    const room = Math.max(0, noiseLen / ctx.sampleRate - decay - END_PAD - NOISE_PAD);
    src.start(t, Math.random() * room);
    src.stop(t + decay + END_PAD);
  }

  function sineHit(t: number, peak: number, fromHz: number, toHz: number, sweep: number, decay: number, out: AudioNode) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fromHz, t);
    osc.frequency.exponentialRampToValueAtTime(toHz, t + sweep);
    const env = percGain(t, peak, decay, out);
    osc.connect(env);
    track(osc, env, [env], t);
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
    // 감쇠는 min(decay, 남은 길이)만큼. 짧은 음은 sustain까지 못 내려가고 도달한 레벨에서 릴리스한다
    const sustainLevel = Math.max(peak * v.sustain, FLOOR);
    const decayLen = Math.min(v.decay, hold - v.attack);
    const level = Math.max(peak + (sustainLevel - peak) * (decayLen / v.decay), FLOOR);
    env.gain.linearRampToValueAtTime(level, t + v.attack + decayLen);
    env.gain.setValueAtTime(level, end);
    env.gain.exponentialRampToValueAtTime(FLOOR, end + RELEASE_SEC);

    let sink: AudioNode = env;
    const chain: AudioNode[] = [env];
    if (v.lowpass !== null) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = v.lowpass;
      f.connect(env);
      chain.push(f);
      sink = f;
    }
    env.connect(out);

    const stopAt = end + RELEASE_SEC + END_PAD;
    const osc = ctx.createOscillator();
    osc.type = v.wave;
    osc.frequency.value = midiHz(n.midi);
    osc.connect(sink);
    track(osc, env, chain, t);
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
      track(up, env, [ug], t);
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
      const now = ctx.currentTime;
      for (const [src, { env, start }] of live) {
        try {
          if (start > now) {
            src.stop(); // 아직 시작 전: 바로 취소
          } else {
            // 울리는 중: 0.01초 시정수로 줄이고 0.05초 뒤 멈춘다(딸깍 방지)
            env.gain.cancelScheduledValues(now);
            env.gain.setValueAtTime(env.gain.value, now); // 어느 브라우저에서나 안전한 현재값 고정
            env.gain.setTargetAtTime(0, now, STOP_FADE_TC);
            src.stop(now + STOP_FADE_SEC);
          }
        } catch {
          // 이미 끝난 소스
        }
      }
      live.clear();
    },
  };
}
