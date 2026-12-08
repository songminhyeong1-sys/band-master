/**
 * 작곡 트리 사기. 못 사면 같은 상태 객체를 그대로 돌려준다.
 */
import { treeNode } from '../content/tree';
import type { GameState } from './state';

export function nodeState(s: GameState, id: string): 'owned' | 'available' | 'locked' {
  if (s.tree.includes(id)) return 'owned';
  const n = treeNode(id);
  if (!n) return 'locked';
  if (n.requires && !s.tree.includes(n.requires)) return 'locked';
  return 'available';
}

/** 노드가 있고, 안 샀고, requires를 샀고, 포인트가 충분하면 살 수 있다 */
export function canBuyNode(s: GameState, id: string): boolean {
  const n = treeNode(id);
  if (!n) return false;
  return nodeState(s, id) === 'available' && s.compositionPoints.gte(n.cost);
}

export function buyNode(s: GameState, id: string): GameState {
  if (!canBuyNode(s, id)) return s;
  const n = treeNode(id)!;
  return { ...s, compositionPoints: s.compositionPoints.sub(n.cost), tree: [...s.tree, id] };
}
