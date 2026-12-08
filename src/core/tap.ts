/**
 * 박자 패드 한 번 누르기: 판정·콤보·획득. 규칙은 설계서 1.2.
 */
import { nearestBeat } from './beat';
import { effects, type Effects } from './effects';
import { D, type Decimal } from './num';
import { totalRate } from './production';
import { addNotes, type GameState } from './state';

export interface TapResult {
  /** 같은 가까운 박에 이미 눌렀다면 무시(false) */
  counted: boolean;
  onBeat: boolean;
  mult: number;
  gain: Decimal;
  combo: number;
}

export const MAX_TAP_MULT = 5;
/** 박자 밖 배율. 아무렇게나 연타하는 것이 박자 맞추기보다 유리하지 않게 한다 */
export const OFF_BEAT_MULT = 0.25;
/** 직전 정박에서 이 박 수보다 멀면 콤보를 1부터 다시 */
export const COMBO_GAP_BEATS = 4;

export function tapMultiplier(combo: number): number {
  return Math.min(MAX_TAP_MULT, 2 + 0.2 * (combo - 1));
}

/** 배율 곱하기 전 한 번 누를 때 얻는 양 */
export function tapBaseGain(s: GameState, fx: Effects = effects(s)): Decimal {
  return D(1).add(totalRate(s, fx).mul(fx.padShare)).mul(fx.padMult);
}

export function tap(s: GameState, tMs: number, originMs: number): { state: GameState; result: TapResult } {
  const bpm = s.song.bpm;
  const { beat, offsetMs } = nearestBeat(tMs, originMs, bpm);
  // 가장 가까운 박마다 1회만 센다(이미 센 박이거나 그보다 이른 박이면 무시)
  if (beat <= s.pad.lastTapBeat) {
    return { state: s, result: { counted: false, onBeat: false, mult: 0, gain: D(0), combo: s.pad.combo } };
  }
  const fx = effects(s);
  const inWindow = Math.abs(offsetMs) <= fx.beatWindowMs;
  let { combo, lastOnBeat } = s.pad;
  let mult = OFF_BEAT_MULT;
  let onBeat = false;
  if (inWindow) {
    combo = beat - lastOnBeat <= COMBO_GAP_BEATS ? combo + 1 : 1;
    lastOnBeat = beat;
    mult = tapMultiplier(combo);
    onBeat = true;
  } else {
    combo = 0;
  }
  const gain = tapBaseGain(s, fx).mul(mult);
  const state = addNotes({ ...s, pad: { combo, lastTapBeat: beat, lastOnBeat } }, gain);
  return { state, result: { counted: true, onBeat, mult, gain, combo } };
}
