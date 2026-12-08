/** 지금 살 수 있는 업그레이드 목록. 자동 업그레이드가 열렸으면 위에 켜기·끄기 */
import { UPGRADES } from '../content/upgrades';
import { isUpgradeAvailable } from '../core/buy';
import { D, formatNum } from '../core/num';
import { isUnlocked } from '../core/unlocks';
import { useGame } from './GameContext';

export function UpgradeList() {
  const { game, snap } = useGame();
  const s = snap.state;
  const list = UPGRADES.filter((u) => isUpgradeAvailable(s, u));
  const toggle = isUnlocked(s, 'autoUpgrades') && (
    <label className="manager">
      <input type="checkbox" checked={s.managers.autoUpgrades} onChange={(e) => game.dispatch({ type: 'toggleManager', id: 'autoUpgrades', on: e.target.checked })} />
      <span>자동 구매</span>
      <span className="row-sub">{s.managers.autoUpgrades ? '켜짐' : '꺼짐'}</span>
    </label>
  );
  if (list.length === 0)
    return (
      <>
        {toggle}
        <p className="empty">아직 살 수 있는 업그레이드가 없습니다.</p>
      </>
    );
  return (
    <>
      {toggle}
      <ul className="list">
        {list.map((u) => (
          <li key={u.id} className="row">
            <div className="row-main">
              <span className="row-name">{u.name}</span>
              <span className="row-sub">{u.desc}</span>
            </div>
            <button
              type="button"
              aria-label={`${u.name} 구매`}
              disabled={s.notes.lt(u.cost)}
              onClick={() => game.dispatch({ type: 'buyUpgrade', id: u.id })}
            >
              {formatNum(D(u.cost))} ♪
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
