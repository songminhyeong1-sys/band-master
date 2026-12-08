/**
 * 1회성 업그레이드 표(음표로 사고, 곡 완성 때 초기화). 숫자는 초기값.
 */
import type { InstrumentId } from './instruments';

export type UpgradeEffect =
  | { kind: 'instrumentMult'; target: InstrumentId; mult: number }
  /** 패드를 누를 때 초당 생산 × share 만큼 더 얻음 */
  | { kind: 'padShare'; share: number }
  /** 시너지 보너스 × mult */
  | { kind: 'synergyBoost'; mult: number }
  /** 정박 판정 창(±ms) */
  | { kind: 'beatWindow'; ms: number };

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  effect: UpgradeEffect;
  requires?: { instrument: InstrumentId; owned: number };
}

export const UPGRADES: readonly UpgradeDef[] = [
  { id: 'drums-x2', name: '새 드럼 스틱', desc: '드럼 생산 ×2', cost: 100, effect: { kind: 'instrumentMult', target: 'drums', mult: 2 }, requires: { instrument: 'drums', owned: 10 } },
  { id: 'drums-x3', name: '더블 페달', desc: '드럼 생산 ×3', cost: 5_000, effect: { kind: 'instrumentMult', target: 'drums', mult: 3 }, requires: { instrument: 'drums', owned: 25 } },
  { id: 'bass-x2', name: '플랫와운드 줄', desc: '베이스 생산 ×2', cost: 1_500, effect: { kind: 'instrumentMult', target: 'bass', mult: 2 }, requires: { instrument: 'bass', owned: 10 } },
  { id: 'bass-x3', name: '베이스 앰프', desc: '베이스 생산 ×3', cost: 75_000, effect: { kind: 'instrumentMult', target: 'bass', mult: 3 }, requires: { instrument: 'bass', owned: 25 } },
  { id: 'rhythm-x2', name: '새 피크', desc: '리듬기타 생산 ×2', cost: 25_000, effect: { kind: 'instrumentMult', target: 'rhythm', mult: 2 }, requires: { instrument: 'rhythm', owned: 10 } },
  { id: 'rhythm-x3', name: '튜브 앰프', desc: '리듬기타 생산 ×3', cost: 1_200_000, effect: { kind: 'instrumentMult', target: 'rhythm', mult: 3 }, requires: { instrument: 'rhythm', owned: 25 } },
  { id: 'keys-x2', name: '서스테인 페달', desc: '키보드 생산 ×2', cost: 400_000, effect: { kind: 'instrumentMult', target: 'keys', mult: 2 }, requires: { instrument: 'keys', owned: 10 } },
  { id: 'keys-x3', name: '빈티지 신스', desc: '키보드 생산 ×3', cost: 20_000_000, effect: { kind: 'instrumentMult', target: 'keys', mult: 3 }, requires: { instrument: 'keys', owned: 25 } },
  { id: 'lead-x2', name: '와우 페달', desc: '리드기타 생산 ×2', cost: 8_000_000, effect: { kind: 'instrumentMult', target: 'lead', mult: 2 }, requires: { instrument: 'lead', owned: 10 } },
  { id: 'lead-x3', name: '시그니처 기타', desc: '리드기타 생산 ×3', cost: 400_000_000, effect: { kind: 'instrumentMult', target: 'lead', mult: 3 }, requires: { instrument: 'lead', owned: 25 } },
  { id: 'pad-1', name: '메트로놈 연습', desc: '패드를 누를 때 초당 생산의 1%를 더 얻음', cost: 500, effect: { kind: 'padShare', share: 0.01 } },
  { id: 'pad-2', name: '그루브 연습', desc: '패드를 누를 때 초당 생산의 2%를 더 얻음', cost: 50_000, effect: { kind: 'padShare', share: 0.02 } },
  { id: 'pad-3', name: '리듬 마스터', desc: '패드를 누를 때 초당 생산의 5%를 더 얻음', cost: 5_000_000, effect: { kind: 'padShare', share: 0.05 } },
  { id: 'synergy-x2', name: '합주 연습', desc: '악기끼리 주는 보너스 ×2', cost: 2_000_000, effect: { kind: 'synergyBoost', mult: 2 } },
  { id: 'beat-window', name: '귀 훈련', desc: '정박 판정 범위 ±80ms → ±110ms', cost: 10_000, effect: { kind: 'beatWindow', ms: 110 } },
];

export function upgradeDef(id: string): UpgradeDef | undefined {
  return UPGRADES.find((u) => u.id === id);
}
