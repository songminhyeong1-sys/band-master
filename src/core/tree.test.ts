import { describe, expect, it } from 'vitest';
import { D } from './num';
import { initialState, type GameState } from './state';
import { buyNode, canBuyNode, nodeState } from './tree';

function withPoints(n: number, tree: string[] = []): GameState {
  return { ...initialState(), compositionPoints: D(n), tree };
}

describe('작곡 트리 사기', () => {
  it('없는 노드는 locked', () => {
    expect(nodeState(withPoints(100), 'no-such-node')).toBe('locked');
  });
  it('requires 없는 노드를 산다', () => {
    const s = buyNode(withPoints(1), 't-mult1');
    expect(s.tree).toEqual(['t-mult1']);
    expect(s.compositionPoints.eq(0)).toBe(true);
  });
  it('requires 미보유면 못 산다', () => {
    const s0 = withPoints(100);
    expect(canBuyNode(s0, 't-mult2')).toBe(false);
    expect(buyNode(s0, 't-mult2')).toBe(s0);
    expect(nodeState(s0, 't-mult2')).toBe('locked');
  });
  it('requires를 샀으면 산다', () => {
    const s0 = withPoints(3, ['t-mult1']);
    expect(nodeState(s0, 't-mult2')).toBe('available');
    const s = buyNode(s0, 't-mult2');
    expect(s.tree).toEqual(['t-mult1', 't-mult2']);
    expect(s.compositionPoints.eq(0)).toBe(true);
  });
  it('포인트가 부족하면 못 산다', () => {
    const s0 = withPoints(0);
    expect(canBuyNode(s0, 't-mult1')).toBe(false);
    expect(buyNode(s0, 't-mult1')).toBe(s0);
  });
  it('두 번 못 산다', () => {
    const s1 = buyNode(withPoints(5), 't-mult1');
    expect(nodeState(s1, 't-mult1')).toBe('owned');
    expect(buyNode(s1, 't-mult1')).toBe(s1);
  });
  it('없는 노드는 못 산다', () => {
    const s0 = withPoints(5);
    expect(buyNode(s0, 'nope')).toBe(s0);
  });
});
