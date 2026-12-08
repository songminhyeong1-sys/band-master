/**
 * 악기별 배율(업그레이드·보유 마일스톤·시너지)과 초당 생산.
 */
import { INSTRUMENT_IDS, OWNED_MILESTONES, SYNERGIES, instrumentDef, type InstrumentId } from '../content/instruments';
import { effects, type Effects } from './effects';
import { D, type Decimal } from './num';
import type { GameState } from './state';

export function instrumentMultiplier(s: GameState, id: InstrumentId, fx: Effects = effects(s)): number {
  let m = fx.instrumentMult[id];
  m *= 2 ** OWNED_MILESTONES.filter((n) => s.owned[id] >= n).length;
  const total = INSTRUMENT_IDS.reduce((a, k) => a + s.owned[k], 0);
  for (const syn of SYNERGIES) {
    if (syn.target !== id) continue;
    const count = syn.source === 'all' ? total : s.owned[syn.source];
    m *= 1 + syn.bonus * Math.floor(count / syn.every) * fx.synergyBoost;
  }
  return m;
}

export function instrumentRate(s: GameState, id: InstrumentId, fx: Effects = effects(s)): Decimal {
  return D(instrumentDef(id).baseRate).mul(s.owned[id]).mul(instrumentMultiplier(s, id, fx)).mul(fx.globalMult);
}

/** 밴드 전체 초당 음표 */
export function totalRate(s: GameState, fx: Effects = effects(s)): Decimal {
  return INSTRUMENT_IDS.reduce((a, id) => a.add(instrumentRate(s, id, fx)), D(0));
}
