/**
 * BGM 규칙: 세기 상한, 심벌 낮춤, 스윙, 사람처럼 흔들기, 리듬기타 스트럼.
 */
import type { NoteEvent, Part } from './types';

export const VEL_CAP: Record<Part, number> = { drums: 0.85, bass: 0.8, rhythm: 0.7, keys: 0.65, lead: 0.8, tap: 0.5 };
/** 심벌류(하이햇·오픈 하이햇·라이드·크래시)는 세기 × 0.6 */
export const CYMBAL_SCALE = 0.6;
export const CYMBAL_NOTES: ReadonlySet<number> = new Set([42, 46, 51, 49]);
export const TIMING_JITTER_SEC = 0.006;
export const VEL_JITTER = 0.06;
export const STRUM_SEC = 0.012;
const VEL_FLOOR = 0.05;

/** 스윙: 박 안 위치가 0.5인 음을 swing × 0.5박 늦춘다(1/3이면 셋잇단 셋째 자리) */
export function swingBeat(beat: number, swing: number): number {
  const frac = beat - Math.floor(beat);
  return Math.abs(frac - 0.5) < 1e-9 ? beat + swing * 0.5 : beat;
}

export interface TimedNote extends NoteEvent { offsetSec: number }

/**
 * 세기 상한·심벌 낮춤·세기 흔들기·타이밍 흔들기·리듬기타 스트럼.
 * 입력 순서를 그대로 지킨다. 타이밍 흔들기는 (part, beat) 묶음마다 한 번만 뽑아
 * 묶음의 모든 음에 같게 더한다(스트럼 간격이 흔들기로 뒤섞이지 않게). 세기 흔들기는 음마다.
 */
export function applyBgm(events: NoteEvent[], swing: number, rand: () => number): TimedNote[] {
  const jitter = new Map<string, number>();
  // 리듬기타 묶음 안 순서: 낮은 음부터
  const strumRank = new Map<NoteEvent, number>();
  const groups = new Map<string, NoteEvent[]>();
  for (const e of events) {
    if (e.part !== 'rhythm') continue;
    const key = `${e.part}|${e.beat}`;
    const g = groups.get(key) ?? [];
    g.push(e);
    groups.set(key, g);
  }
  for (const g of groups.values()) {
    [...g].sort((a, b) => a.midi - b.midi).forEach((e, k) => strumRank.set(e, k));
  }

  return events.map((e) => {
    const key = `${e.part}|${e.beat}`;
    let j = jitter.get(key);
    if (j === undefined) {
      j = (rand() * 2 - 1) * TIMING_JITTER_SEC;
      jitter.set(key, j);
    }
    const base = e.drum && CYMBAL_NOTES.has(e.midi) ? e.vel * CYMBAL_SCALE : e.vel;
    const vel = Math.min(VEL_CAP[e.part], Math.max(VEL_FLOOR, base + (rand() * 2 - 1) * VEL_JITTER));
    const strum = (strumRank.get(e) ?? 0) * STRUM_SEC;
    // 스윙으로 시작이 늦어진 만큼 길이를 줄여 음의 끝은 그대로 둔다(같은 음끼리 겹치거나 마디 밖으로 넘치지 않게)
    const sb = swingBeat(e.beat, swing);
    const dur = sb === e.beat ? e.dur : Math.max(0.05, e.dur - (sb - e.beat));
    return { ...e, beat: sb, dur, vel, offsetSec: j + strum };
  });
}
