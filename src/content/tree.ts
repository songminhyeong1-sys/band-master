/** 작곡 트리: 작곡 포인트로 사는 노드 표. requires는 먼저 사야 하는 노드. */

export type TreeEffect =
  | { kind: 'globalMult'; mult: number }
  | { kind: 'padMult'; mult: number }
  /** 한도를 이 값으로(가장 큰 것) */
  | { kind: 'offlineCapHours'; hours: number }
  /** 곡 시작 음표(가장 큰 것) */
  | { kind: 'startNotes'; notes: number }
  /** 곱해서 누적 */
  | { kind: 'priceMult'; mult: number }
  /** 루퍼 효율을 이 값으로(가장 큰 것) */
  | { kind: 'looperEff'; eff: number };

export interface TreeNode {
  id: string;
  name: string;
  desc: string;
  cost: number;
  requires?: string;
  effect: TreeEffect;
}

export const TREE: readonly TreeNode[] = [
  { id: 't-mult1', name: '첫 데모', desc: '모든 생산 ×1.5', cost: 1, effect: { kind: 'globalMult', mult: 1.5 } },
  { id: 't-pad1', name: '박자 감각', desc: '패드 획득 ×2', cost: 1, effect: { kind: 'padMult', mult: 2 } },
  { id: 't-offline1', name: '연습실 열쇠', desc: '오프라인 한도 2시간', cost: 2, effect: { kind: 'offlineCapHours', hours: 2 } },
  { id: 't-start1', name: '선급금', desc: '곡 시작 때 100 ♪', cost: 2, requires: 't-mult1', effect: { kind: 'startNotes', notes: 100 } },
  { id: 't-mult2', name: '편곡 공부', desc: '모든 생산 ×2', cost: 3, requires: 't-mult1', effect: { kind: 'globalMult', mult: 2 } },
  { id: 't-discount1', name: '중고 악기점', desc: '악기 가격 ×0.9', cost: 3, requires: 't-start1', effect: { kind: 'priceMult', mult: 0.9 } },
  { id: 't-looper1', name: '루퍼 연습', desc: '루퍼 효율 75%', cost: 4, requires: 't-pad1', effect: { kind: 'looperEff', eff: 0.75 } },
  { id: 't-offline2', name: '합숙', desc: '오프라인 한도 4시간', cost: 5, requires: 't-offline1', effect: { kind: 'offlineCapHours', hours: 4 } },
  { id: 't-mult3', name: '녹음실', desc: '모든 생산 ×2', cost: 8, requires: 't-mult2', effect: { kind: 'globalMult', mult: 2 } },
  { id: 't-start2', name: '투자 유치', desc: '곡 시작 때 100,000 ♪', cost: 8, requires: 't-start1', effect: { kind: 'startNotes', notes: 100000 } },
  { id: 't-pad2', name: '그루브 머신', desc: '패드 획득 ×3', cost: 10, requires: 't-pad1', effect: { kind: 'padMult', mult: 3 } },
  { id: 't-discount2', name: '협찬', desc: '악기 가격 ×0.85', cost: 12, requires: 't-discount1', effect: { kind: 'priceMult', mult: 0.85 } },
  { id: 't-offline3', name: '투어 버스', desc: '오프라인 한도 8시간', cost: 15, requires: 't-offline2', effect: { kind: 'offlineCapHours', hours: 8 } },
  { id: 't-looper2', name: '완벽한 루프', desc: '루퍼 효율 100%', cost: 20, requires: 't-looper1', effect: { kind: 'looperEff', eff: 1 } },
  { id: 't-mult4', name: '프로듀서', desc: '모든 생산 ×3', cost: 30, requires: 't-mult3', effect: { kind: 'globalMult', mult: 3 } },
  { id: 't-offline4', name: '전속 계약', desc: '오프라인 한도 12시간', cost: 40, requires: 't-offline3', effect: { kind: 'offlineCapHours', hours: 12 } },
];

export function treeNode(id: string): TreeNode | undefined {
  return TREE.find((n) => n.id === id);
}
