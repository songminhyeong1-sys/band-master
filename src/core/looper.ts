/**
 * 루퍼 페달: 센 클릭을 마디 단위로 녹음해 두었다가 이후 마디마다 반복 재생해 음표를 번다.
 * 박 번호는 Game이 박자 격자에서 구해 넘긴다(core는 시계를 모른다). 해금(looper) 전에는 아무것도 하지 않는다.
 */
import { effects } from './effects';
import { D, type Decimal } from './num';
import { NEVER, type GameState } from './state';
import { tapBaseGain } from './tap';
import { isUnlocked } from './unlocks';

/** 센 클릭 하나를 녹음한다(마디 번호 = floor(beat / meter)). 새 마디면 이전 마디(taking)가 비어 있지 않을 때 loop로 올린다 */
export function recordTap(s: GameState, beat: number, mult: number): GameState {
  if (!isUnlocked(s, 'looper')) return s;
  const bar = Math.floor(beat / s.song.meter);
  const lp = s.looper;
  // 이미 지난 마디의 클릭은 녹음하지 않는다
  if (lp.bar !== NEVER && bar < lp.bar) return s;
  if (bar === lp.bar) return { ...s, looper: { ...lp, taking: [...lp.taking, mult] } };
  const loop = lp.taking.length > 0 ? lp.taking : lp.loop;
  return { ...s, looper: { bar, taking: [mult], loop } };
}

/** 지금 마디 번호가 녹음 중인 마디보다 크면 taking을 loop로 올리고 비운다(빈 마디는 마지막 녹음을 지우지 않는다) */
export function rollLooper(s: GameState, currentBar: number): GameState {
  if (!isUnlocked(s, 'looper')) return s;
  const lp = s.looper;
  if (lp.bar === NEVER || currentBar <= lp.bar || lp.taking.length === 0) return s;
  return { ...s, looper: { bar: currentBar, taking: [], loop: lp.taking } };
}

/** 루퍼가 seconds 동안 버는 음표: tapBaseGain × Σloop × looperEff × (seconds / 마디 길이 초) */
export function looperGain(s: GameState, seconds: number): Decimal {
  if (!isUnlocked(s, 'looper') || s.looper.loop.length === 0 || !(seconds > 0)) return D(0);
  const fx = effects(s);
  const sum = s.looper.loop.reduce((a, b) => a + b, 0);
  const barSec = (60 / s.song.bpm) * s.song.meter;
  return tapBaseGain(s, fx).mul(sum * fx.looperEff * (seconds / barSec));
}
