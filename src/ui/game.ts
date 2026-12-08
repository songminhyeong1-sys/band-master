/**
 * Game: 게임 하나의 실행 상태. 50ms 루프로 tick, 30초마다·탭을 떠날 때 저장,
 * 화면 행동(dispatch)을 core 함수로 옮긴다. React는 subscribe/getSnapshot으로 읽는다.
 * 시계는 밖에서 받는다(perfNow = 박자 판정용, wallNow = 저장 시각용) — 테스트에서 가짜 시계를 넣는다.
 */
import type { GameGenreId } from '../content/genreRules';
import type { InstrumentId } from '../content/instruments';
import type { Milestone } from '../content/milestones';
import type { PedalId } from '../content/pedals';
import { releaseAlbum } from '../core/album';
import { beatMs, nearestBeat } from '../core/beat';
import { buyAll, buyInstrument, buyInstrumentMany, buyUpgrade } from '../core/buy';
import { looperGain, recordTap, rollLooper } from '../core/looper';
import { D, type Decimal } from '../core/num';
import { buyPedal, equipPedal, unequipPedal } from '../core/pedals';
import { completeSong } from '../core/song';
import { addNotes, initialPad, normalizeMinPoints, type GameState, type ManagerId } from '../core/state';
import { tap, type TapResult } from '../core/tap';
import { tick } from '../core/tick';
import { buyNode } from '../core/tree';
import { isGenreUnlocked, newMilestones } from '../core/unlocks';
import { exportCode, importCode } from '../save/code';
import { applyOffline } from '../save/offline';
import { SaveError } from '../save/serialize';
import { loadGame, saveGame, type LoadSource } from '../save/storage';

export const LOOP_MS = 50;
export const AUTOSAVE_MS = 30_000;
/** 루프 사이가 이보다 길면 절전·탭 정지로 보고 오프라인 규칙으로 진행한다(브라우저의 숨은 탭 늦춤은 약 1분까지) */
export const SLEEP_GAP_SEC = 120;
/**
 * 새 곡의 박자 격자(마디 0)를 이만큼 뒤에 시작한다. 스케줄러는 최대 TICK_MS(25ms) 늦게 돌고
 * 이미 시작한 마디는 건너뛰므로, 기준점을 지금으로 잡으면 마디 0이 통째로 빠진다(약 2초 무음).
 * 스케줄러 tick 간격보다 길고 미리 예약 길이(LOOKAHEAD_MS 250ms)보다 짧아야 한다.
 */
export const NEW_SONG_LEAD_MS = 120;

export interface GameDeps {
  perfNow: () => number;
  wallNow: () => number;
  storage: Storage;
  /** 입력 지연 보정(ms). 입력 시각에서 뺀다. 기본 0 */
  tapOffsetMs?: number;
}

export interface OfflineReport {
  seconds: number;
  gained: Decimal;
  /** 그동안 자동 곡 완성으로 완성한 곡 수 */
  songs: number;
}

/** 알림 목록에 넣을 마일스톤: 엔딩은 엔딩 화면(EndingModal)이 알리므로 뺀다 */
function noticeable(ms: readonly Milestone[]): Milestone[] {
  return ms.filter((m) => !m.features.includes('ending'));
}

export interface Snapshot {
  state: GameState;
  /** 박 번호 0의 시각(perfNow 기준) */
  beatOriginMs: number;
  lastTap: TapResult | null;
  /** 센 클릭 수(화면 효과를 다시 틀 때 씀) */
  tapSeq: number;
  offline: OfflineReport | null;
  loadSource: LoadSource;
  importError: string | null;
  speed: number;
  /** 저장이 막힌 이유: 더 새 버전 세이브·저장소 사용 불가는 저장을 멈추고, 실패는 다음 저장 때 다시 시도 */
  saveIssue: null | 'newer' | 'unavailable' | 'failed';
  /** 루퍼에 반복 중인 녹음이 있는가(BeatPad 표시용, state.looper에서 파생) */
  looperActive: boolean;
  /** 반복 중인 녹음의 클릭 수(state.looper.loop 길이) */
  looperBeats: number;
  /** 아직 안 닫은 새 마일스톤 알림(앞에서부터 하나씩 dismissNotice) */
  pendingNotices: Milestone[];
}

export type Action =
  | { type: 'tap'; atMs?: number }
  | { type: 'buyInstrument'; id: InstrumentId }
  /** 같은 악기 여러 대: 숫자면 그만큼 다 살 수 있을 때만, 'max'면 살 수 있는 만큼 */
  | { type: 'buyInstrumentMany'; id: InstrumentId; count: number | 'max' }
  /** 전체 구매: 보이는 악기·업그레이드를 싼 것부터 살 게 없을 때까지 */
  | { type: 'buyAll' }
  | { type: 'buyUpgrade'; id: string }
  | { type: 'completeSong' }
  | { type: 'importCode'; code: string }
  | { type: 'dismissOffline' }
  | { type: 'chooseGenre'; genre: GameGenreId }
  | { type: 'buyNode'; id: string }
  | { type: 'buyPedal'; id: PedalId }
  | { type: 'equipPedal'; id: PedalId }
  | { type: 'unequipPedal'; id: PedalId }
  | { type: 'toggleManager'; id: ManagerId; on: boolean }
  | { type: 'setAutoComplete'; enabled: boolean; minPoints: number }
  | { type: 'releaseAlbum' }
  | { type: 'dismissEnding' }
  | { type: 'dismissNotice' }
  | { type: 'devAdd'; what: 'cp' | 'fans' | 'songs' | 'albums'; amount: number }
  | { type: 'devAddNotes'; amount: number }
  | { type: 'devSpeed'; speed: number };

/** 소리 등 화면 밖에서 듣는 알림. 상태가 실제로 바뀐 경우에만 보낸다 */
export type GameEvent =
  | { type: 'tap'; result: TapResult }
  | { type: 'purchase' }
  | { type: 'songComplete' }
  | { type: 'milestone'; milestone: Milestone }
  | { type: 'albumRelease' };

export class Game {
  private readonly deps: GameDeps;
  private snap: Snapshot;
  private readonly listeners = new Set<() => void>();
  private readonly eventListeners = new Set<(e: GameEvent) => void>();
  private lastPerf: number;
  private lastSaveWall: number;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(deps: GameDeps) {
    this.deps = deps;
    const loaded = loadGame(deps.storage);
    let state = loaded.state;
    let offline: OfflineReport | null = null;
    if (loaded.savedAt !== null) {
      const r = applyOffline(state, (deps.wallNow() - loaded.savedAt) / 1000, deps.wallNow());
      // 오프라인 중 자동 곡 완성으로 곡이 바뀌었으면 패드 기억을 비운다(기준점은 아래에서 지금으로 잡힌다)
      state = r.state.song.index !== state.song.index ? { ...r.state, pad: initialPad() } : r.state;
      if (r.appliedSec > 0) offline = { seconds: r.appliedSec, gained: r.gained, songs: r.state.songsCompleted - loaded.state.songsCompleted };
    }
    this.lastPerf = deps.perfNow();
    this.lastSaveWall = deps.wallNow();
    this.snap = {
      state,
      beatOriginMs: this.lastPerf,
      lastTap: null,
      tapSeq: 0,
      offline,
      loadSource: loaded.source,
      importError: null,
      speed: 1,
      saveIssue: loaded.source === 'newer' || loaded.source === 'unavailable' ? loaded.source : null,
      looperActive: false,
      looperBeats: 0,
      // 불러오는 동안(오프라인 진행) 새로 닿은 마일스톤은 알림 목록에만 쌓는다(이벤트는 보내지 않음)
      pendingNotices: noticeable(newMilestones(loaded.state, state)),
    };
    this.snap = this.withDerived(this.snap);
  }

  getSnapshot = (): Snapshot => this.snap;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  /** 게임 알림을 듣는다(탭·구매·곡 완성). 해제 함수를 돌려준다 */
  onEvent(fn: (e: GameEvent) => void): () => void {
    this.eventListeners.add(fn);
    return () => {
      this.eventListeners.delete(fn);
    };
  }

  private emit(e: GameEvent): void {
    // 듣는 쪽(소리 등)이 던져도 다른 듣는 쪽과 게임은 계속 돈다
    for (const fn of this.eventListeners) {
      try {
        fn(e);
      } catch (err) {
        console.warn('게임 이벤트 듣는 쪽에서 오류', err);
      }
    }
  }

  perfNow(): number {
    return this.deps.perfNow();
  }

  /** 입력 이벤트 시각(atMs)이 말이 되면 그것을, 아니면 지금 시각을 쓴다. 지연 보정을 뺀다 */
  private tapTime(atMs: number | undefined): number {
    const now = this.deps.perfNow();
    const ok = atMs !== undefined && Number.isFinite(atMs) && atMs > 0 && atMs <= now + 50 && atMs >= now - 1000;
    return (ok ? atMs : now) - (this.deps.tapOffsetMs ?? 0);
  }

  /**
   * 상태를 바꾼다. 곡 번호가 바뀌었으면(수동·자동 곡 완성 공통) 새 곡은 1마디 1박부터(기준점은 NEW_SONG_LEAD_MS 뒤):
   * BPM이 바뀌므로 상태·기준점·탭 표시를 한 번의 set으로 바꾸고, 저장한 뒤 songComplete 알림을 보낸다.
   * 알림이 두 번 가면 첫 스냅샷이 새 BPM에 옛 기준점을 담기 때문이다. 곡이 바뀌었는지를 돌려준다.
   */
  private commit(next: GameState, patch: Partial<Snapshot> = {}): boolean {
    if (next.song.index === this.snap.state.song.index) {
      this.set({ ...patch, state: next });
      return false;
    }
    this.set({ ...patch, state: { ...next, pad: initialPad() }, lastTap: null, beatOriginMs: this.deps.perfNow() + NEW_SONG_LEAD_MS });
    this.save();
    this.emit({ type: 'songComplete' });
    return true;
  }

  /** 상태에서 파생되는 스냅숏 칸(루퍼 표시)을 맞춘다 */
  private withDerived(snap: Snapshot): Snapshot {
    const loop = snap.state.looper.loop;
    return { ...snap, looperActive: loop.length > 0, looperBeats: loop.length };
  }

  /**
   * 스냅숏을 바꾼다. 상태가 바뀌면 새로 닿은 마일스톤을 알림 목록에 쌓고 milestone 이벤트를 보낸다
   * (동작·step·오프라인 모두 여기를 지난다). quiet는 세이브 코드 불러오기처럼 진행이 아닌 교체용.
   */
  private set(patch: Partial<Snapshot>, quiet = false): void {
    const prev = this.snap.state;
    const fresh = !quiet && patch.state && patch.state !== prev ? newMilestones(prev, patch.state) : [];
    const shown = noticeable(fresh);
    const pending = shown.length > 0 ? [...(patch.pendingNotices ?? this.snap.pendingNotices), ...shown] : patch.pendingNotices;
    this.snap = this.withDerived({ ...this.snap, ...patch, ...(pending ? { pendingNotices: pending } : {}) });
    for (const fn of this.listeners) fn();
    for (const m of fresh) this.emit({ type: 'milestone', milestone: m });
  }

  dispatch(a: Action): void {
    const s = this.snap.state;
    switch (a.type) {
      case 'tap': {
        const t = this.tapTime(a.atMs);
        const r = tap(s, t, this.snap.beatOriginMs);
        if (r.result.counted) {
          // 루퍼 녹음: 이 클릭이 닿은 박 번호와 배율(해금 전에는 recordTap이 무시).
          // 새 곡 기준점 전(박 번호 음수)의 클릭은 마디 0에 넣는다
          const beat = Math.max(0, nearestBeat(t, this.snap.beatOriginMs, s.song.bpm).beat);
          this.set({ state: recordTap(r.state, beat, r.result.mult), lastTap: r.result, tapSeq: this.snap.tapSeq + 1 });
          this.emit({ type: 'tap', result: r.result });
        }
        return;
      }
      case 'buyInstrument': {
        const next = buyInstrument(s, a.id);
        this.set({ state: next });
        if (next !== s) this.emit({ type: 'purchase' });
        return;
      }
      case 'buyInstrumentMany':
      case 'buyAll': {
        const next = a.type === 'buyAll' ? buyAll(s) : buyInstrumentMany(s, a.id, a.count);
        if (next === s) return;
        this.set({ state: next });
        this.emit({ type: 'purchase' });
        return;
      }
      case 'buyUpgrade': {
        const next = buyUpgrade(s, a.id);
        this.set({ state: next });
        if (next !== s) this.emit({ type: 'purchase' });
        return;
      }
      case 'completeSong': {
        const next = completeSong(s, this.deps.wallNow());
        if (next === s) return;
        // 곡이 실제로 바뀌었을 때만(상태·기준점·저장·알림은 commit이 한꺼번에 처리)
        this.commit(next);
        return;
      }
      case 'chooseGenre':
        if (isGenreUnlocked(s, a.genre) && s.nextGenre !== a.genre) this.set({ state: { ...s, nextGenre: a.genre } });
        return;
      case 'buyNode':
      case 'buyPedal': {
        const next = a.type === 'buyNode' ? buyNode(s, a.id) : buyPedal(s, a.id);
        if (next === s) return;
        this.set({ state: next });
        this.emit({ type: 'purchase' });
        return;
      }
      case 'equipPedal':
      case 'unequipPedal': {
        const next = a.type === 'equipPedal' ? equipPedal(s, a.id) : unequipPedal(s, a.id);
        if (next !== s) this.set({ state: next });
        return;
      }
      case 'toggleManager':
        if (s.managers[a.id] !== a.on) this.set({ state: { ...s, managers: { ...s.managers, [a.id]: a.on } } });
        return;
      case 'setAutoComplete': {
        // 환경설정이라 이상한 값은 고쳐 받는다(1 이상 정수, 숫자가 아니면 이전 값)
        const minPoints = normalizeMinPoints(a.minPoints, s.autoComplete.minPoints);
        this.set({ state: { ...s, autoComplete: { enabled: a.enabled === true, minPoints } } });
        return;
      }
      case 'releaseAlbum': {
        const next = releaseAlbum(s, this.deps.wallNow());
        if (next === s) return;
        // 곡도 바뀌므로 곡 완성과 같은 경로(기준점·저장·songComplete)를 탄 뒤 앨범 알림
        this.commit(next);
        this.emit({ type: 'albumRelease' });
        return;
      }
      case 'dismissEnding':
        if (!s.endingSeen) this.set({ state: { ...s, endingSeen: true } });
        return;
      case 'dismissNotice':
        if (this.snap.pendingNotices.length > 0) this.set({ pendingNotices: this.snap.pendingNotices.slice(1) });
        return;
      case 'devAdd': {
        const n = a.amount;
        if (!Number.isFinite(n) || n <= 0) return;
        const whole = Math.floor(n);
        if (a.what === 'cp') this.set({ state: { ...s, compositionPoints: s.compositionPoints.add(n) } });
        else if (a.what === 'fans') this.set({ state: { ...s, fans: s.fans.add(n) } });
        // 곡 수는 이번 앨범 곡 수도 함께 올린다(앨범 발매 조건을 개발용으로 바로 맞출 수 있게)
        else if (a.what === 'songs') this.set({ state: { ...s, songsCompleted: s.songsCompleted + whole, album: { ...s.album, songs: s.album.songs + whole } } });
        else this.set({ state: { ...s, albumsReleased: s.albumsReleased + whole } });
        return;
      }
      case 'importCode':
        try {
          const r = importCode(a.code);
          // 저장소가 아예 막혀 있으면 '사용 불가'를 유지한다(저장 실패로 바뀌어 용량 안내가 뜨지 않게)
          const issue = this.snap.saveIssue === 'unavailable' ? 'unavailable' : null;
          this.set({ state: { ...r.state, pad: initialPad() }, importError: null, offline: null, saveIssue: issue, pendingNotices: [] }, true);
          this.save(true);
        } catch (e) {
          this.set({ importError: e instanceof SaveError ? e.message : '세이브 코드를 읽지 못했습니다' });
        }
        return;
      case 'dismissOffline':
        this.set({ offline: null });
        return;
      case 'devAddNotes':
        this.set({ state: addNotes(s, D(a.amount)) });
        return;
      case 'devSpeed':
        this.set({ speed: a.speed });
        return;
    }
  }

  /** 루프 한 번: 흐른 시간만큼 진행, 30초가 지났으면 저장 */
  step(): void {
    const now = this.deps.perfNow();
    const realSec = (now - this.lastPerf) / 1000;
    this.lastPerf = now;
    if (realSec > SLEEP_GAP_SEC) {
      // 절전·탭 정지: 탭을 닫았다 연 것과 같은 규칙(최대 1시간). 아직 안 닫은 알림이 있으면 더한다
      const r = applyOffline(this.snap.state, realSec, this.deps.wallNow());
      const prev = this.snap.offline;
      const songs = r.state.songsCompleted - this.snap.state.songsCompleted;
      const offline =
        r.gained.gt(0) || songs > 0
          ? { seconds: (prev?.seconds ?? 0) + r.appliedSec, gained: (prev?.gained ?? D(0)).add(r.gained), songs: (prev?.songs ?? 0) + songs }
          : prev;
      this.commit(r.state, { offline });
    } else {
      // 열어 둔 탭은(숨겨져 타이머가 늦어져도) 플레이 중: 1초 이하로 나눠 진행한다
      let st = rollLooper(this.snap.state, this.currentBar(now));
      for (let left = realSec * this.snap.speed; left > 0; left -= 1) {
        const dt = Math.min(1, left);
        st = tick(st, dt, this.deps.wallNow());
        // 루퍼 재생: 온라인 경로에서만(오프라인·잠자기에는 없음)
        const lg = looperGain(st, dt);
        if (lg.gt(0)) st = addNotes(st, lg);
      }
      if (st !== this.snap.state) this.commit(st);
    }
    // 벽시계가 뒤로 갔을 때도(elapsed < 0) 저장해 기준 시각을 다시 잡는다
    const elapsed = this.deps.wallNow() - this.lastSaveWall;
    if (elapsed >= AUTOSAVE_MS || elapsed < 0) this.save();
  }

  /** 지금 시각이 속한 마디 번호(박자 격자 기준). 새 곡 기준점 전이면 0 */
  private currentBar(nowMs: number): number {
    const { bpm, meter } = this.snap.state.song;
    return Math.max(0, Math.floor((nowMs - this.snap.beatOriginMs) / beatMs(bpm) / meter));
  }

  /** retryUnavailable: 세이브 코드를 불러온 직후처럼 저장소가 돌아왔을 수 있을 때 'unavailable'이어도 한 번 시도한다 */
  save(retryUnavailable = false): void {
    const issue = this.snap.saveIssue;
    if (issue === 'newer' || (issue === 'unavailable' && !retryUnavailable)) return;
    const r = saveGame(this.deps.storage, this.snap.state, this.deps.wallNow());
    // 성공이든 실패든 기준 시각을 갱신한다(실패해도 50ms마다 재시도하지 않고 다음 주기에 다시 시도)
    this.lastSaveWall = this.deps.wallNow();
    if (r === 'newer') this.set({ saveIssue: 'newer' });
    else if (r === 'failed') {
      // 사용 불가였다면 계속 사용 불가로 안내(용량 부족 안내가 뜨지 않게)
      if (issue !== 'failed' && issue !== 'unavailable') this.set({ saveIssue: 'failed' });
    } else if (issue === 'failed' || issue === 'unavailable') this.set({ saveIssue: null });
  }

  exportCode(): string {
    return exportCode(this.snap.state, this.deps.wallNow());
  }

  start(): void {
    if (this.timer !== null) return;
    this.lastPerf = this.deps.perfNow();
    this.timer = setInterval(() => this.step(), LOOP_MS);
    document.addEventListener('visibilitychange', this.onHide);
    window.addEventListener('pagehide', this.onPageHide);
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    document.removeEventListener('visibilitychange', this.onHide);
    window.removeEventListener('pagehide', this.onPageHide);
  }

  private onHide = (): void => {
    if (document.visibilityState === 'hidden') this.save();
  };

  private onPageHide = (): void => {
    this.save();
  };
}
