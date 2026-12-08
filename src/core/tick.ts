/**
 * 시간 흐름: dtSec초 동안 악기가 만든 음표를 더한다.
 * 경과가 0 이하·NaN·무한대이면(PC 시계 되돌림 등) 무시하고, 결과가 깨지면 이전 상태를 돌려준다.
 */
import { totalRate } from './production';
import { addNotes, isStateFinite, type GameState } from './state';

export function tick(s: GameState, dtSec: number): GameState {
  if (!Number.isFinite(dtSec) || dtSec <= 0) return s;
  const next = addNotes({ ...s, playTimeSec: s.playTimeSec + dtSec }, totalRate(s).mul(dtSec));
  return isStateFinite(next) ? next : s;
}
