/** 작곡 탭: 작곡 포인트로 사는 트리 노드 목록 */
import { TREE, treeNode } from '../content/tree';
import { canBuyNode, nodeState } from '../core/tree';
import { D, formatNum } from '../core/num';
import { useGame } from './GameContext';

export function CompositionTab() {
  const { game, snap } = useGame();
  const s = snap.state;
  return (
    <section>
      <p className="hint">
        작곡 포인트 <strong>{formatNum(s.compositionPoints)}</strong> — 곡 완성으로 받고, 앨범을 발매하면 트리가 초기화됩니다.
      </p>
      <ul className="list">
        {TREE.map((n) => {
          const st = nodeState(s, n.id);
          const need = n.requires ? treeNode(n.requires)?.name : undefined;
          return (
            <li key={n.id} className={st === 'owned' ? 'row owned' : 'row'}>
              <div className="row-main">
                <span className="row-name">{n.name}</span>
                <span className="row-sub">{n.desc}</span>
                {st === 'locked' && <span className="row-sub">필요: {need ?? n.requires}</span>}
              </div>
              {st === 'owned' ? (
                <span className="badge" aria-label={`${n.name} 보유`}>✓</span>
              ) : (
                <button
                  type="button"
                  aria-label={`${n.name} 구매`}
                  disabled={!canBuyNode(s, n.id)}
                  onClick={() => game.dispatch({ type: 'buyNode', id: n.id })}
                >
                  {formatNum(D(n.cost))} 포인트
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
