/**
 * 미리 예약하는 스케줄러. 게임 박자 격자에서 곧 시작할 마디를 골라
 * 마디 음을 오디오 시각으로 바꿔 백엔드에 넘긴다.
 * 시계를 직접 만지지 않고 deps로만 읽으므로 테스트에서 시간을 마음대로 돌릴 수 있다.
 */
import type { Part } from '../jam/types';
import type { TimedNote } from '../jam/bgm';
import { barDurMs, barStartMs, ctxTimeFor, type ClockAnchor } from './clock';

export interface Grid { originMs: number; bpm: number; meter: number }
export interface ScheduledNote { part: Part; ctxTime: number; durSec: number; midi: number; vel: number; drum: boolean }
export interface SchedulerDeps {
  perfNow(): number;
  anchor(): ClockAnchor;
  grid(): Grid;
  /** 마디 하나의 음(TimedNote, beat는 스윙 적용 뒤) */
  render(bar: number): TimedNote[];
  play(notes: ScheduledNote[]): void;
  /** 마디 시작 직전에 불림(백엔드 교체·프로그램 설정용). 그 마디 시작 오디오 시각을 준다 */
  onBarStart?(bar: number, ctxTime: number): void;
  /** 미리 예약할 길이(ms). 없으면 LOOKAHEAD_MS. 컨트롤러가 document.hidden이면 HIDDEN_LOOKAHEAD_MS를 준다 */
  lookaheadMs?(): number;
  /** 오디오 컨텍스트의 currentTime(초). 있으면 출력 지연만큼 더 앞서 예약하고, currentTime보다 이른 음은 버린다 */
  ctxNow?(): number;
  /** 오디오가 돌고 있는지(suspended면 false). false인 동안은 예약하지 않고 재개 뒤 밀린 마디 없이 새로 시작한다 */
  running?(): boolean;
  /** 격자(origin·bpm·meter)가 바뀌면 불림(첫 관찰 때는 안 불림) */
  onGridChange?(): void;
}
export const LOOKAHEAD_MS = 250;
export const HIDDEN_LOOKAHEAD_MS = 1500;
export const TICK_MS = 25;

/** 이번에 예약할 마디들: 시작 시각이 now ~ now+lookahead 안이고 아직 예약하지 않은 것(오름차순). 이미 시작한 마디는 건너뜀 */
export function barsDue(nowMs: number, g: Grid, lastBar: number | null, lookaheadMs: number): number[] {
  const dur = barDurMs(g.bpm, g.meter);
  if (!(dur > 0)) return [];
  let first = Math.ceil((nowMs - g.originMs) / dur);
  if (lastBar !== null && lastBar + 1 > first) first = lastBar + 1;
  // 기준점이 조금 뒤(새 곡)면 ceil이 -0이 되므로 0으로 맞춘다
  first = Math.max(0, first);
  const last = Math.floor((nowMs + lookaheadMs - g.originMs) / dur);
  const out: number[] = [];
  for (let b = first; b <= last; b++) out.push(b);
  return out;
}

export class JamScheduler {
  private lastBar: number | null = null;
  private lastGrid: Grid | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private deps: SchedulerDeps) {}

  private warned = new Set<string>();

  /** 한 번 돌기. 오류가 나도 던지지 않고(같은 메시지는 한 번만 warn) 다음 tick에서 계속한다 */
  tick(): void {
    try {
      this.run();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!this.warned.has(msg)) {
        this.warned.add(msg);
        console.warn('[band-master] 잼 예약 중 오류(소리만 건너뜀):', err);
      }
    }
  }

  /** 격자가 바뀌었으면(origin·bpm·meter) lastBar를 비운다 */
  private run(): void {
    const d = this.deps;
    const g = d.grid();
    const p = this.lastGrid;
    const changed = p !== null && (p.originMs !== g.originMs || p.bpm !== g.bpm || p.meter !== g.meter);
    if (changed) this.lastBar = null;
    this.lastGrid = { ...g };
    if (changed) d.onGridChange?.();

    // 오디오가 멈춘 동안은 예약하지 않는다(재개 뒤 밀린 마디가 한꺼번에 쌓이는 것 방지)
    if (d.running && !d.running()) {
      this.lastBar = null;
      return;
    }

    const now = d.perfNow();
    const anchor = d.anchor();
    const audioNow = ctxTimeFor(now, anchor);
    const ctxNow = d.ctxNow?.();
    // 출력 지연(컨텍스트 시각이 스피커 시각보다 앞선 만큼)을 미리 예약 길이에 더한다
    const latencyMs = ctxNow === undefined ? 0 : Math.max(0, ctxNow - audioNow) * 1000;
    const bars = barsDue(now, g, this.lastBar, (d.lookaheadMs?.() ?? LOOKAHEAD_MS) + latencyMs);
    if (bars.length === 0) return;

    const beatMs = 60000 / g.bpm;
    const dropBefore = ctxNow ?? audioNow;
    for (const bar of bars) {
      // 오류가 나는 마디를 매 tick 되풀이하지 않도록 먼저 지나간 것으로 친다
      this.lastBar = bar;
      const start = barStartMs(g.originMs, g.bpm, g.meter, bar);
      d.onBarStart?.(bar, ctxTimeFor(start, anchor));
      const out: ScheduledNote[] = [];
      for (const n of d.render(bar)) {
        const ctxTime = ctxTimeFor(start + n.beat * beatMs, anchor) + n.offsetSec;
        // 이미 지난 시각의 음은 버린다
        if (ctxTime < dropBefore) continue;
        out.push({ part: n.part, ctxTime, durSec: (n.dur * beatMs) / 1000, midi: n.midi, vel: n.vel, drum: n.drum });
      }
      // 마디마다 따로 넘긴다(백엔드 교체가 마디 중간에 끼지 않게: onBarStart 직후 그 마디 음이 바로 간다)
      if (out.length > 0) d.play(out);
    }
  }

  start(): void {
    if (this.timer !== null) return;
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  stop(): void {
    if (this.timer === null) return;
    clearInterval(this.timer);
    this.timer = null;
  }
}
