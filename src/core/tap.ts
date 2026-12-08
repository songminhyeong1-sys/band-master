/**
 * 박자 패드 한 번 누르기: 판정·콤보·획득. 규칙은 설계서 1.2.
 */
import { nearestBeat, slotIndex } from './beat';
import { effects, type Effects } from './effects';
import { D, type Decimal } from './num';
import { totalRate } from './production';
import { addNotes, type GameState } from './state';

export interface TapResult {
  /** 16분 칸 중복이라 무시했으면 false */
  counted: boolean;
  onBeat: boolean;
  mult: number;
  gain: Decimal;
  combo: number;
}

export const MAX_TAP_MULT = 5;
/** 직전 정박에서 이 박 수보다 멀면 콤보를 1부터 다시 */
export const COMBO_GAP_BEATS = 4;

export function tapMultiplier(combo: number): number {
  return Math.min(MAX_TAP_MULT, 2 + 0.2 * (combo - 1));
}

/** 배율 곱하기 전 한 번 누를 때 얻는 양 */
export function tapBaseGain(s: GameState, fx: Effects = effects(s)): Decimal {
  return D(1).add(totalRate(s, fx).mul(fx.padShare));
}

export function tap(s: GameState, tMs: number, originMs: number): { state: GameState; result: TapResult } {
  const bpm = s.song.bpm;
  const slot = slotIndex(tMs, originMs, bpm);
  if (slot === s.pad.lastSlot) {
    return { state: s, result: { counted: false, onBeat: false, mult: 0, gain: D(0), combo: s.pad.combo } };
  }
  const fx = effects(s);
  const { beat, offsetMs } = nearestBeat(tMs, originMs, bpm);
  const inWindow = Math.abs(offsetMs) <= fx.beatWindowMs;
  let { combo, lastOnBeat } = s.pad;
  let mult = 1;
  let onBeat = false;
  if (inWindow && beat !== lastOnBeat) {
    combo = beat - lastOnBeat <= COMBO_GAP_BEATS ? combo + 1 : 1;
    lastOnBeat = beat;
    mult = tapMultiplier(combo);
    onBeat = true;
  } else if (!inWindow) {
    combo = 0;
  }
  const gain = tapBaseGain(s, fx).mul(mult);
  const state = addNotes({ ...s, pad: { combo, lastSlot: slot, lastOnBeat } }, gain);
  return { state, result: { counted: true, onBeat, mult, gain, combo } };
}
