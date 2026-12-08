/**
 * 게임 박자 격자(performance.now ms) ↔ 오디오 시각(AudioContext 초).
 * getOutputTimestamp()가 있으면 그 짝(contextTime ↔ performanceTime)이 "스피커에서 나오는 시각" 기준이라 출력 지연이 이미 들어 있다.
 * 없으면 currentTime + 지연(outputLatency 또는 baseLatency)을 빼서 맞춘다.
 */
export interface ClockAnchor {
  ctxTime: number;
  perfMs: number;
  latencySec: number;
}

export interface CtxLike {
  currentTime: number;
  outputLatency?: number;
  baseLatency?: number;
  getOutputTimestamp?: () => { contextTime?: number; performanceTime?: number };
}

export function readAnchor(ctx: CtxLike, perfNow: number): ClockAnchor {
  const ts = ctx.getOutputTimestamp?.();
  if (ts && ts.contextTime !== undefined && ts.performanceTime !== undefined && ts.performanceTime > 0) {
    return { ctxTime: ts.contextTime, perfMs: ts.performanceTime, latencySec: 0 };
  }
  return { ctxTime: ctx.currentTime, perfMs: perfNow, latencySec: ctx.outputLatency || ctx.baseLatency || 0 };
}

/** 이 perf 시각에 들리게 하려면 예약할 오디오 시각 */
export function ctxTimeFor(perfMs: number, a: ClockAnchor): number {
  return a.ctxTime + (perfMs - a.perfMs) / 1000 - a.latencySec;
}

export function barDurMs(bpm: number, meter: number): number {
  return (60000 / bpm) * meter;
}

export function barStartMs(originMs: number, bpm: number, meter: number, bar: number): number {
  return originMs + bar * barDurMs(bpm, meter);
}
