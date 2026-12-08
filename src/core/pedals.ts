/**
 * 이펙터 페달 사기(팬)·장착. 못 하면 같은 상태 객체를 그대로 돌려준다.
 */
import { PEDAL_MAX_LEVEL, pedalCost, type PedalId } from '../content/pedals';
import type { GameState } from './state';
import { isUnlocked, pedalSlots } from './unlocks';

/** 슬롯이 하나라도 열려 있어야(pedalSlot1) 살 수 있다 */
export function canBuyPedal(s: GameState, id: PedalId): boolean {
  if (!isUnlocked(s, 'pedalSlot1')) return false;
  const lv = s.pedals[id];
  return lv < PEDAL_MAX_LEVEL && s.fans.gte(pedalCost(id, lv));
}

export function buyPedal(s: GameState, id: PedalId): GameState {
  if (!canBuyPedal(s, id)) return s;
  const lv = s.pedals[id];
  return { ...s, fans: s.fans.sub(pedalCost(id, lv)), pedals: { ...s.pedals, [id]: lv + 1 } };
}

/** 레벨 1 이상, 안 낀 것, 빈 슬롯이 있을 때만 */
export function equipPedal(s: GameState, id: PedalId): GameState {
  if (s.pedals[id] < 1 || s.equipped.includes(id) || s.equipped.length >= pedalSlots(s)) return s;
  return { ...s, equipped: [...s.equipped, id] };
}

export function unequipPedal(s: GameState, id: PedalId): GameState {
  if (!s.equipped.includes(id)) return s;
  return { ...s, equipped: s.equipped.filter((p) => p !== id) };
}
