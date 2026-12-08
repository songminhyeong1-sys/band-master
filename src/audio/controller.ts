/**
 * 오디오 컨트롤러: 게임과 소리를 잇는다.
 * - unlock()(사용자 동작 안)에서 처음 AudioContext·믹서·신스 백엔드·스케줄러를 만들어 잼을 시작하고, SF2를 받기 시작한다.
 * - SF2가 준비되면 다음 마디 시작에서 신스 → GM으로 바꾼다(신스는 stopAll 하지 않아 앞 마디 음이 자연스럽게 끝난다).
 * - 탭·구매 소리는 Game 알림을 듣고 탭 파트로 낸다.
 * - 음소거여도 스케줄러는 계속 돈다(다시 켤 때 바로 이어짐).
 * 오디오 객체는 AudioDeps로 바꿔 넣을 수 있어 테스트에서 가짜를 쓴다.
 */
import { GENRES, type GenreId } from '../content/genres';
import { beatMs } from '../core/beat';
import { nearestMidi } from '../music/pitch';
import type { Game } from '../ui/game';
import type { Backend } from './engine/backend';
import { barDurMs, ctxTimeFor, readAnchor } from './engine/clock';
import { createGmBackend } from './engine/gmBackend';
import { createMixer as defaultCreateMixer, type Mixer } from './engine/mixer';
import { HIDDEN_LOOKAHEAD_MS, JamScheduler, LOOKAHEAD_MS, type ScheduledNote } from './engine/scheduler';
import { createSynthBackend } from './engine/synthBackend';
import { chordsForBar, renderBar } from './jam/arrange';
import { jamSpec, type JamSpec } from './jam/spec';
import { loadAudioSettings, saveAudioSettings, type AudioSettings } from './settings';

export interface AudioDeps {
  createContext(): AudioContext;
  storage: Storage;
  /** 박자 격자 시계(performance.now). 테스트에서 바꿔 넣는다. 기본 performance.now */
  perfNow?: () => number;
  /** 테스트에서 바꿔 넣는다 */
  createMixer?(ctx: AudioContext): Mixer;
  createSynth?(ctx: AudioContext, mixer: Mixer): Backend;
  createGm?(ctx: AudioContext, mixer: Mixer): { backend: Backend; ready: Promise<void> };
}

export type BackendKind = 'none' | 'synth' | 'gm';

/** 화면이 다시 그릴 때 보는 값(바뀔 때만 새 객체) */
export interface AudioSnapshot {
  started: boolean;
  backendKind: BackendKind;
  settings: AudioSettings;
}

export class AudioController {
  private settingsNow: AudioSettings;
  private devGenre: GenreId | null = null;
  private ctx: AudioContext | null = null;
  private mixer: Mixer | null = null;
  private scheduler: JamScheduler | null = null;
  private backend: Backend | null = null;
  private gm: Backend | null = null;
  private gmReady = false;
  private appliedBackend: Backend | null = null;
  private appliedGenre: GenreId | null = null;
  private snap: AudioSnapshot;
  private readonly listeners = new Set<() => void>();
  private readonly offEvent: () => void;
  private readonly perfNow: () => number;
  /** running을 한 번이라도 겪었는지(첫 running 전환은 정지 뒤 재개가 아니므로 건너뛴다) */
  private seenRunning = false;
  private onStateChange: (() => void) | null = null;

  constructor(
    private readonly game: Game,
    private readonly deps: AudioDeps,
  ) {
    this.perfNow = deps.perfNow ?? (() => performance.now());
    this.settingsNow = loadAudioSettings(deps.storage);
    this.snap = this.makeSnap();
    this.offEvent = game.onEvent((e) => {
      if (!this.ctx || !this.backend) return;
      if (e.type === 'tap') this.tapSound(e.result.onBeat);
      else if (e.type === 'purchase') this.purchaseSound();
      // 곡 완성 등으로 격자가 바뀌면 스케줄러의 onGridChange가 stopAll 한다
    });
  }

  get started(): boolean {
    return this.ctx !== null;
  }
  get settings(): AudioSettings {
    return this.settingsNow;
  }
  get backendKind(): BackendKind {
    return this.backend ? this.backend.kind : 'none';
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  getSnapshot = (): AudioSnapshot => this.snap;

  private makeSnap(): AudioSnapshot {
    return { started: this.started, backendKind: this.backendKind, settings: this.settingsNow };
  }
  private changed(): void {
    this.snap = this.makeSnap();
    for (const fn of this.listeners) fn();
  }

  /** 사용자 동작(패드 누르기·음소거 해제) 안에서 부른다. 처음이면 만들어 시작, 아니면 resume만 */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = this.deps.createContext();
    this.ctx = ctx;
    this.seenRunning = ctx.state === 'running';
    // 멈췄다 돌아오면 쌓여 있던 예약 음이 한꺼번에 울리지 않도록 비운다(스케줄러가 지금부터 다시 예약)
    this.onStateChange = () => {
      if (ctx.state !== 'running') return;
      if (!this.seenRunning) {
        this.seenRunning = true;
        return;
      }
      this.backend?.stopAll();
    };
    ctx.addEventListener('statechange', this.onStateChange);
    void ctx.resume();
    const mixer = (this.deps.createMixer ?? defaultCreateMixer)(ctx);
    this.mixer = mixer;
    mixer.setVolume(this.settingsNow.volume);
    mixer.setMuted(this.settingsNow.muted);
    this.backend = (this.deps.createSynth ?? createSynthBackend)(ctx, mixer);

    this.scheduler = new JamScheduler({
      perfNow: this.perfNow,
      anchor: () => readAnchor(ctx, this.perfNow()),
      grid: () => {
        const s = this.game.getSnapshot();
        return { originMs: s.beatOriginMs, bpm: s.state.song.bpm, meter: s.state.song.meter };
      },
      render: (bar) => renderBar(this.spec(), bar),
      play: (notes) => this.backend?.play(notes),
      onBarStart: (_bar, ctxTime) => this.onBarStart(ctxTime),
      ctxNow: () => ctx.currentTime,
      running: () => ctx.state === 'running',
      onGridChange: () => this.backend?.stopAll(),
      lookaheadMs: () => (typeof document !== 'undefined' && document.hidden ? HIDDEN_LOOKAHEAD_MS : LOOKAHEAD_MS),
    });
    this.scheduler.start();

    // SF2 받기. 실패하면 신스로 계속한다
    const gm = (this.deps.createGm ?? createGmBackend)(ctx, mixer);
    this.gm = gm.backend;
    gm.ready.then(
      () => {
        this.gmReady = true;
      },
      () => {
        this.gm = null;
      },
    );
    this.changed();
  }

  private spec(): JamSpec {
    return jamSpec(this.game.getSnapshot().state, this.devGenre ? { genre: this.devGenre } : undefined);
  }

  private onBarStart(ctxTime: number): void {
    if (!this.mixer) return;
    if (this.gmReady && this.gm && this.backend?.kind === 'synth') {
      // 이 마디부터 GM으로(신스는 그대로 두어 앞 마디 음이 자연스럽게 끝나게 한다)
      this.backend = this.gm;
      this.changed();
    }
    const genre = this.spec().genre;
    if (genre !== this.appliedGenre || this.backend !== this.appliedBackend) {
      this.backend?.setGenre(GENRES[genre], ctxTime);
      this.mixer.setGenreGain(GENRES[genre].gain, ctxTime);
      this.appliedGenre = genre;
      this.appliedBackend = this.backend;
    }
  }

  /** 지금 시각의 마디·박과 그 자리 코드의 근음 */
  private chordNow(): { root: number; nextBeatPerfMs: number } {
    const g = this.game.getSnapshot();
    const { bpm, meter } = g.state.song;
    const now = this.perfNow();
    const spec = this.spec();
    const dur = barDurMs(bpm, meter);
    const bar = Math.floor((now - g.beatOriginMs) / dur);
    const bm = beatMs(bpm);
    const beatPos = (now - g.beatOriginMs) / bm - bar * meter;
    const root = chordsForBar(spec, bar).chordAt(beatPos).root;
    const nextBeat = Math.ceil((now - g.beatOriginMs) / bm);
    return { root, nextBeatPerfMs: g.beatOriginMs + nextBeat * bm };
  }

  private tapSound(onBeat: boolean): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + 0.005;
    const notes: ScheduledNote[] = [{ part: 'tap', ctxTime: t, durSec: 0.1, midi: 37, vel: onBeat ? 0.45 : 0.3, drum: true }];
    if (onBeat) {
      const { root } = this.chordNow();
      notes.push({ part: 'tap', ctxTime: t, durSec: 0.4, midi: nearestMidi(root, 72), vel: 0.35, drum: false });
    }
    this.backend!.play(notes);
  }

  private purchaseSound(): void {
    const ctx = this.ctx!;
    const { root, nextBeatPerfMs } = this.chordNow();
    const t = Math.max(ctxTimeFor(nextBeatPerfMs, readAnchor(ctx, this.perfNow())), ctx.currentTime + 0.005);
    this.backend!.play([{ part: 'tap', ctxTime: t, durSec: 0.5, midi: nearestMidi((root + 7) % 12, 76), vel: 0.3, drum: false }]);
  }

  setVolume(v: number): void {
    const volume = Math.min(1, Math.max(0, v));
    this.settingsNow = { ...this.settingsNow, volume };
    saveAudioSettings(this.deps.storage, this.settingsNow);
    this.mixer?.setVolume(volume);
    this.changed();
  }

  setMuted(m: boolean): void {
    this.settingsNow = { ...this.settingsNow, muted: m };
    saveAudioSettings(this.deps.storage, this.settingsNow);
    this.mixer?.setMuted(m);
    this.changed();
  }

  /** 개발 도구: 장르 강제. null이면 게임 상태대로 */
  setDevGenre(g: GenreId | null): void {
    this.devGenre = g;
    this.changed();
  }

  dispose(): void {
    this.offEvent();
    this.scheduler?.stop();
    if (this.ctx && this.onStateChange) this.ctx.removeEventListener('statechange', this.onStateChange);
    this.onStateChange = null;
    this.backend?.stopAll();
    void this.ctx?.close();
    this.ctx = null;
    this.mixer = null;
    this.scheduler = null;
    this.backend = null;
    this.gm = null;
    this.changed();
  }
}
