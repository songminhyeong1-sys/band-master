/**
 * 가격·보이기 규칙·구매. 살 수 없으면 같은 상태 객체를 그대로 돌려준다.
 */
import { INSTRUMENT_IDS, instrumentDef, type InstrumentId } from '../content/instruments';
import { UPGRADES, upgradeDef, type UpgradeDef } from '../content/upgrades';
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

/** 한 번에 여러 대 살 때 반복 상한(값이 아주 커져도 화면이 멈추지 않게) */
export const MAX_BULK_BUYS = 10_000;

/** 같은 악기를 n대 사는 데 드는 값(지금 보유 수부터). n대를 다 못 사도 합계는 계산한다 */
export function instrumentCostN(s: GameState, id: InstrumentId, n: number, fx: Effects = effects(s)): Decimal {
  let total = D(0);
  let st = s;
  for (let i = 0; i < n; i++) {
    total = total.add(instrumentCost(st, id, fx));
    st = { ...st, owned: { ...st.owned, [id]: st.owned[id] + 1 } };
  }
  return total;
}

/** 지금 음표로 그 악기를 몇 대 살 수 있는가(최대 MAX_BULK_BUYS) */
export function affordableCount(s: GameState, id: InstrumentId, fx: Effects = effects(s)): number {
  if (!isInstrumentVisible(s, id)) return 0;
  // instrumentCost와 같은 식을 상태를 복사하지 않고 반복(화면이 그릴 때마다 부르므로)
  const d = instrumentDef(id);
  const growth = D(d.costGrowth);
  let price = D(d.baseCost).mul(growth.pow(s.owned[id])).mul(fx.priceMult);
  let notes = s.notes;
  let n = 0;
  while (n < MAX_BULK_BUYS) {
    const c = price.ceil();
    if (notes.lt(c)) break;
    notes = notes.sub(c);
    price = price.mul(growth);
    n++;
  }
  return n;
}

/** 같은 악기를 count대(또는 'max'면 살 수 있는 만큼) 산다. 숫자면 count대를 다 살 수 있을 때만 산다 */
export function buyInstrumentMany(s: GameState, id: InstrumentId, count: number | 'max'): GameState {
  const fx = effects(s);
  const can = affordableCount(s, id, fx);
  const n = count === 'max' ? can : can >= count ? count : 0;
  if (n <= 0) return s;
  let st = s;
  for (let i = 0; i < n; i++) st = buyInstrument(st, id, fx);
  return st;
}

/**
 * 전체 구매: 보이는 악기와 살 수 있는 업그레이드 중 가장 싼 것부터, 살 게 없을 때까지 반복(최대 MAX_BULK_BUYS번).
 * 같은 값이면 업그레이드 → 악기(INSTRUMENT_IDS 순). 업그레이드를 사면 효과를 다시 계산한다
 */
export function buyAll(s: GameState): GameState {
  let st = s;
  let fx = effects(st);
  for (let i = 0; i < MAX_BULK_BUYS; i++) {
    let best: { kind: 'upgrade'; id: string; cost: Decimal } | { kind: 'instrument'; id: InstrumentId; cost: Decimal } | null = null;
    for (const u of UPGRADES) {
      if (!isUpgradeAvailable(st, u)) continue;
      const cost = D(u.cost);
      if (best === null || cost.lt(best.cost)) best = { kind: 'upgrade', id: u.id, cost };
    }
    for (const id of INSTRUMENT_IDS) {
      if (!isInstrumentVisible(st, id)) continue;
      const cost = instrumentCost(st, id, fx);
      if (best === null || cost.lt(best.cost)) best = { kind: 'instrument', id, cost };
    }
    if (best === null || st.notes.lt(best.cost)) break;
    if (best.kind === 'upgrade') {
      st = buyUpgrade(st, best.id);
      fx = effects(st);
    } else {
      st = buyInstrument(st, best.id, fx);
    }
  }
  return st;
}

/** 전체 구매로 살 수 있는 것이 하나라도 있는가(버튼 켜기·끄기용, buyAll을 돌리지 않고 싸게 확인) */
export function canBuyAny(s: GameState): boolean {
  const fx = effects(s);
  if (INSTRUMENT_IDS.some((id) => isInstrumentVisible(s, id) && s.notes.gte(instrumentCost(s, id, fx)))) return true;
  return UPGRADES.some((u) => isUpgradeAvailable(s, u) && s.notes.gte(u.cost));
}
