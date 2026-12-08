/** 이펙터 페달 표. 팬으로 레벨을 올리고, 장착했을 때만 효과가 난다. */

export type PedalId = 'overdrive' | 'compressor' | 'delay' | 'chorus' | 'reverb';
export const PEDAL_IDS: readonly PedalId[] = ['overdrive', 'compressor', 'delay', 'chorus', 'reverb'];

export interface PedalDef {
  id: PedalId;
  name: string;
  /** 그 레벨에서의 효과를 한국어로 */
  desc: (level: number) => string;
  baseCost: number;
}

export const PEDAL_MAX_LEVEL = 10;
/** 오버드라이브·코러스·컴프레서: 레벨마다 배율 +이 값(효과 = 1 + 이 값 × 레벨) */
export const PEDAL_MULT_PER_LEVEL = 0.75;

export const PEDALS: Record<PedalId, PedalDef> = {
  overdrive: { id: 'overdrive', name: '오버드라이브', baseCost: 1, desc: (l) => `리드기타·리듬기타 생산 ×${1 + PEDAL_MULT_PER_LEVEL * l}` },
  compressor: { id: 'compressor', name: '컴프레서', baseCost: 1, desc: (l) => `패드 획득 ×${1 + PEDAL_MULT_PER_LEVEL * l}` },
  delay: { id: 'delay', name: '딜레이', baseCost: 1, desc: (l) => `루퍼 효율 +${Math.round(10 * l)}%p` },
  chorus: { id: 'chorus', name: '코러스', baseCost: 1, desc: (l) => `키보드·베이스 생산 ×${1 + PEDAL_MULT_PER_LEVEL * l}` },
  reverb: { id: 'reverb', name: '리버브', baseCost: 1, desc: (l) => `오프라인 한도 +${l}시간` },
};

/** 다음 레벨 가격(팬) = baseCost × (level + 1) */
export function pedalCost(id: PedalId, level: number): number {
  return PEDALS[id].baseCost * (level + 1);
}
