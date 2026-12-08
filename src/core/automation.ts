/**
 * 자동화: 매니저(악기 자동 구매)·자동 업그레이드·자동 곡 완성. tick 안에서 돌아 오프라인에도 같다.
 */
import { MANAGER_MAX_BUYS_PER_TICK } from '../content/balance';
import { INSTRUMENT_IDS, type InstrumentId } from '../content/instruments';
import { MANAGER_INSTRUMENTS } from '../content/milestones';
import { UPGRADES } from '../content/upgrades';
import { buyInstrument, buyUpgrade, instrumentCost, isInstrumentVisible, isUpgradeAvailable } from './buy';
import { effects } from './effects';
import type { GameState } from './state';
import { canCompleteSong, completeSong, songPoints } from './song';
import { isUnlocked } from './unlocks';

/** 해금되고 켜진 매니저가 맡은 악기들 */
function managedInstruments(s: GameState): Set<InstrumentId> {
  const set = new Set<InstrumentId>();
  for (const m of Object.keys(MANAGER_INSTRUMENTS) as (keyof typeof MANAGER_INSTRUMENTS)[]) {
    if (isUnlocked(s, m) && s.managers[m]) for (const id of MANAGER_INSTRUMENTS[m]) set.add(id);
  }
  return set;
}

/** 맡은 악기 중 보이는 것에서 가장 싼 것부터 반복해서 산다(최대 MANAGER_MAX_BUYS_PER_TICK번) */
export function runManagers(s: GameState): GameState {
  const managed = managedInstruments(s);
  if (managed.size === 0) return s;
  let st = s;
  // 악기를 사도 효과(트리·장르·페달·업그레이드)는 변하지 않으므로 한 번만 계산한다
  const fx = effects(s);
  for (let i = 0; i < MANAGER_MAX_BUYS_PER_TICK; i++) {
    let best: InstrumentId | null = null;
    let bestCost = null as ReturnType<typeof instrumentCost> | null;
    for (const id of INSTRUMENT_IDS) {
      if (!managed.has(id) || !isInstrumentVisible(st, id)) continue;
      const c = instrumentCost(st, id, fx);
      // 엄격하게 작을 때만 바꾼다 → 같은 값이면 INSTRUMENT_IDS 앞 순서가 남는다
      if (bestCost === null || c.lt(bestCost)) {
        best = id;
        bestCost = c;
      }
    }
    if (best === null || bestCost === null || st.notes.lt(bestCost)) break;
    st = buyInstrument(st, best, fx);
  }
  return st;
}

/** autoUpgrades가 해금·켜짐이면 살 수 있는 업그레이드를 싼 것부터 모두 산다 */
export function runAutoUpgrades(s: GameState): GameState {
  if (!isUnlocked(s, 'autoUpgrades') || !s.managers.autoUpgrades) return s;
  let st = s;
  for (;;) {
    const next = UPGRADES.filter((u) => isUpgradeAvailable(st, u) && st.notes.gte(u.cost)).sort((a, b) => a.cost - b.cost)[0];
    if (!next) return st;
    st = buyUpgrade(st, next.id);
  }
}

/** autoComplete 해금·켜짐이고 곡을 끝낼 수 있고 포인트가 minPoints 이상이면 곡 완성 */
export function runAutoComplete(s: GameState, nowWall: number): GameState {
  if (!isUnlocked(s, 'autoComplete') || !s.autoComplete.enabled) return s;
  if (!canCompleteSong(s) || !songPoints(s).gte(s.autoComplete.minPoints)) return s;
  return completeSong(s, nowWall);
}
