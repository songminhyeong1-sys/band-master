/**
 * 가격·보이기 규칙·구매. 살 수 없으면 같은 상태 객체를 그대로 돌려준다.
 */
import { instrumentDef, type InstrumentId } from '../content/instruments';
import { upgradeDef, type UpgradeDef } from '../content/upgrades';
import { effects, type Effects } from './effects';
import { D, type Decimal } from './num';
import type { GameState } from './state';

/** fx를 넘기면 다시 계산하지 않는다(가격 배율은 악기를 사도 안 변하므로 구매 반복문에서 한 번만 계산) */
export function instrumentCost(s: GameState, id: InstrumentId, fx: Effects = effects(s)): Decimal {
  const d = instrumentDef(id);
  return D(d.baseCost).mul(D(d.costGrowth).pow(s.owned[id])).mul(fx.priceMult).ceil();
}

/** 드럼은 처음부터, 나머지는 이번 곡에서 기본 가격의 절반을 벌었거나 이미 가지고 있으면 보인다 */
export function isInstrumentVisible(s: GameState, id: InstrumentId): boolean {
  if (id === 'drums' || s.owned[id] > 0) return true;
  return s.songEarned.gte(instrumentDef(id).baseCost / 2);
}

export function buyInstrument(s: GameState, id: InstrumentId, fx: Effects = effects(s)): GameState {
  if (!isInstrumentVisible(s, id)) return s;
  const cost = instrumentCost(s, id, fx);
  if (s.notes.lt(cost)) return s;
  return { ...s, notes: s.notes.sub(cost), owned: { ...s.owned, [id]: s.owned[id] + 1 } };
}

export function isUpgradeAvailable(s: GameState, u: UpgradeDef): boolean {
  if (s.upgrades.includes(u.id)) return false;
  return !u.requires || s.owned[u.requires.instrument] >= u.requires.owned;
}

export function buyUpgrade(s: GameState, id: string): GameState {
  const u = upgradeDef(id);
  if (!u || !isUpgradeAvailable(s, u) || s.notes.lt(u.cost)) return s;
  return { ...s, notes: s.notes.sub(u.cost), upgrades: [...s.upgrades, id] };
}
