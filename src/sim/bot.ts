/**
 * 밸런스 시뮬레이터용 가상 플레이어. 실제 게임 로직(src/core)만 쓴다.
 * 박마다 패드를 한 번 누르고(정박률 onBeatRate), 1초마다 tick, 본전이 가장 빨리 뽑히는 것부터 산다.
 * 계획 4에서 "틈틈이 확인형"(하루 5번 × 10분 + 오프라인)으로 넓힌다.
 */
import { INSTRUMENT_IDS, type InstrumentId } from '../content/instruments';
import { UPGRADES } from '../content/upgrades';
import { beatMs } from '../core/beat';
import { buyInstrument, buyUpgrade, instrumentCost, isInstrumentVisible, isUpgradeAvailable } from '../core/buy';
import { D, type Decimal } from '../core/num';
import { totalRate } from '../core/production';
import { canCompleteSong } from '../core/song';
import { initialState, type GameState } from '../core/state';
import { OFF_BEAT_MULT, tap, tapBaseGain } from '../core/tap';
import { tick } from '../core/tick';

export interface SimOptions {
  onBeatRate: number;
  seed: number;
  maxSec: number;
  /** true면 첫 곡을 완성할 수 있게 되는 순간 멈춘다 */
  stopAtSong: boolean;
}

export interface SimResult {
  firstSongSec: number | null;
  state: GameState;
}

type Choice = { kind: 'instrument'; id: InstrumentId } | { kind: 'upgrade'; id: string };

/** 같은 seed면 늘 같은 난수열 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 정박 한 번의 평균 배율. 측정법: 이 bot과 같은 방식(박마다 1회, 정박률 0.7, 빗나감은 박 + 0.4박)으로
 * 새 규칙 tap()을 10만 박 눌러 배율 평균을 내면 1.81, 거기서 빗나감(0.3 × 0.25)을 빼고 0.7로 나눈 값.
 */
const AVG_ON_BEAT_MULT = 2.48;

/** 패드 수입 어림값(평균 배율 ≈ 정박률 × 2.48 + 빗나감 × OFF_BEAT_MULT). 업그레이드 가치 비교에만 쓴다 */
function padIncomePerSec(s: GameState, onBeatRate: number): number {
  const tapsPerSec = 1000 / beatMs(s.song.bpm);
  const avgMult = onBeatRate * AVG_ON_BEAT_MULT + (1 - onBeatRate) * OFF_BEAT_MULT;
  return tapsPerSec * avgMult * tapBaseGain(s).toNumber();
}

function income(s: GameState, onBeatRate: number): number {
  return totalRate(s).toNumber() + padIncomePerSec(s, onBeatRate);
}

function choices(s: GameState): Choice[] {
  const inst: Choice[] = INSTRUMENT_IDS.filter((id) => isInstrumentVisible(s, id)).map((id) => ({ kind: 'instrument', id }));
  const upg: Choice[] = UPGRADES.filter((u) => u.effect.kind !== 'beatWindow' && isUpgradeAvailable(s, u)).map((u) => ({ kind: 'upgrade', id: u.id }));
  return [...inst, ...upg];
}

function costOf(s: GameState, c: Choice): Decimal {
  return c.kind === 'instrument' ? instrumentCost(s, c.id) : D(UPGRADES.find((u) => u.id === c.id)!.cost);
}

function apply(s: GameState, c: Choice): GameState {
  return c.kind === 'instrument' ? buyInstrument(s, c.id) : buyUpgrade(s, c.id);
}

/** 본전 회수 시간(가격 ÷ 늘어나는 초당 수입)이 가장 짧은 선택 */
export function bestChoice(s: GameState, onBeatRate: number): Choice | null {
  const before = income(s, onBeatRate);
  let best: Choice | null = null;
  let bestPayback = Infinity;
  for (const c of choices(s)) {
    const cost = costOf(s, c);
    const gain = income(apply({ ...s, notes: cost }, c), onBeatRate) - before;
    if (gain <= 0) continue;
    const payback = cost.toNumber() / gain;
    if (payback < bestPayback) {
      bestPayback = payback;
      best = c;
    }
  }
  return best;
}

export function simulate(o: SimOptions): SimResult {
  const rand = mulberry32(o.seed);
  let s = initialState();
  for (let t = 0; t < o.maxSec; t++) {
    const b = beatMs(s.song.bpm);
    for (let k = Math.ceil((t * 1000) / b); k * b < (t + 1) * 1000; k++) {
      const hit = rand() < o.onBeatRate;
      s = tap(s, k * b + (hit ? 0 : b * 0.4), 0).state;
    }
    s = tick(s, 1);
    for (let c = bestChoice(s, o.onBeatRate); c && s.notes.gte(costOf(s, c)); c = bestChoice(s, o.onBeatRate)) {
      const next = apply(s, c);
      if (next === s) break; // 살 수 없었으면(있어서는 안 되지만) 무한 반복 방지
      s = next;
    }
    if (o.stopAtSong && canCompleteSong(s)) return { firstSongSec: t + 1, state: s };
  }
  return { firstSongSec: null, state: s };
}
