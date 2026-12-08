/**
 * 오프라인 진행: 다시 열었을 때 비운 시간(한도까지)만큼 진행시킨다.
 * 계획 3에서 매니저가 오프라인에도 사므로 지금부터 시간을 나눠 tick을 여러 번 돌린다(최대 1,000번).
 * 패드·루퍼는 오프라인에 동작하지 않는다.
 */
import { BASE_OFFLINE_CAP_SEC } from '../content/balance';
import { effects } from '../core/effects';
import { D, type Decimal } from '../core/num';
import type { GameState } from '../core/state';
import { tick } from '../core/tick';

export { BASE_OFFLINE_CAP_SEC };
export const MAX_OFFLINE_STEPS = 1000;

/** 기본 1시간 + 작곡 트리·리버브 페달 */
export function offlineCapSec(s: GameState): number {
  return effects(s).offlineCapSec;
}

export interface OfflineResult {
  state: GameState;
  appliedSec: number;
  gained: Decimal;
}

export function applyOffline(s: GameState, elapsedSec: number, nowWall?: number): OfflineResult {
  if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) return { state: s, appliedSec: 0, gained: D(0) };
  const sec = Math.min(elapsedSec, offlineCapSec(s));
  const steps = Math.min(MAX_OFFLINE_STEPS, Math.max(1, Math.ceil(sec / 10)));
  let st = s;
  for (let i = 0; i < steps; i++) st = tick(st, sec / steps, nowWall);
  return { state: st, appliedSec: sec, gained: st.totalEarned.sub(s.totalEarned) };
}
