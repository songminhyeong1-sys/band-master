/**
 * 악기(생산자) 표. 숫자는 초기값이다 — 밸런스 시뮬레이터(src/sim)로 조정한다.
 */
export type InstrumentId = 'drums' | 'bass' | 'rhythm' | 'keys' | 'lead';

export interface InstrumentDef {
  id: InstrumentId;
  name: string;
  /** 첫 대 가격(♪). n대째 가격 = baseCost × costGrowth^보유 수(올림) */
  baseCost: number;
  costGrowth: number;
  /** 한 대가 1초에 만드는 음표 */
  baseRate: number;
}

export const INSTRUMENTS: readonly InstrumentDef[] = [
  { id: 'drums', name: '드럼', baseCost: 15, costGrowth: 1.15, baseRate: 0.5 },
  { id: 'bass', name: '베이스', baseCost: 200, costGrowth: 1.16, baseRate: 4 },
  { id: 'rhythm', name: '리듬기타', baseCost: 3000, costGrowth: 1.17, baseRate: 30 },
  { id: 'keys', name: '키보드', baseCost: 50_000, costGrowth: 1.18, baseRate: 250 },
  { id: 'lead', name: '리드기타', baseCost: 1_000_000, costGrowth: 1.2, baseRate: 2500 },
];

export const INSTRUMENT_IDS: readonly InstrumentId[] = INSTRUMENTS.map((i) => i.id);

export function instrumentDef(id: InstrumentId): InstrumentDef {
  return INSTRUMENTS.find((i) => i.id === id)!;
}

/** 같은 악기를 이만큼 가지면 그 악기 생산 ×2 (넘은 기준마다) */
export const OWNED_MILESTONES: readonly number[] = [25, 50, 100, 200];

export interface SynergyDef {
  target: InstrumentId;
  /** 'all' = 밴드 전체 악기 수 */
  source: InstrumentId | 'all';
  bonus: number;
  every: number;
}

/** target 생산 × (1 + bonus × floor(source 수 / every) × 시너지 강화 배율) */
export const SYNERGIES: readonly SynergyDef[] = [
  { target: 'drums', source: 'bass', bonus: 0.03, every: 1 },
  { target: 'bass', source: 'drums', bonus: 0.01, every: 1 },
  { target: 'rhythm', source: 'keys', bonus: 0.03, every: 1 },
  { target: 'keys', source: 'rhythm', bonus: 0.01, every: 1 },
  { target: 'lead', source: 'all', bonus: 0.05, every: 10 },
];
