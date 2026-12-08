/** 악기 목록: 보이는 악기만, 보유 수·초당 생산·가격 버튼. 매니저가 열렸으면 맡은 악기 위에 켜기·끄기 */
import { INSTRUMENTS } from '../content/instruments';
import { MANAGER_INSTRUMENTS } from '../content/milestones';
import { instrumentCost, isInstrumentVisible } from '../core/buy';
import { formatNum } from '../core/num';
import { instrumentRate } from '../core/production';
import { isUnlocked } from '../core/unlocks';
import { useGame } from './GameContext';

const MANAGERS = ['managerRhythm', 'managerHarmony', 'managerLead'] as const;

export function InstrumentList() {
  const { game, snap } = useGame();
  const s = snap.state;
  return (
    <ul className="list">
      {INSTRUMENTS.filter((d) => isInstrumentVisible(s, d.id)).map((d) => {
        const cost = instrumentCost(s, d.id);
        // 매니저 한 명이 맡은 악기 묶음에서 첫 악기 위에 한 번만 보인다
        const mgr = MANAGERS.find((m) => MANAGER_INSTRUMENTS[m][0] === d.id && isUnlocked(s, m));
        const label = mgr && MANAGER_INSTRUMENTS[mgr].map((i) => INSTRUMENTS.find((x) => x.id === i)!.name).join('·');
        return (
          <li key={d.id} className="row-group">
            {mgr && (
              <label className="manager">
                <input type="checkbox" checked={s.managers[mgr]} onChange={(e) => game.dispatch({ type: 'toggleManager', id: mgr, on: e.target.checked })} />
                <span>{label} 매니저</span>
                <span className="row-sub">{s.managers[mgr] ? '켜짐' : '꺼짐'}</span>
              </label>
            )}
            <div className="row">
              <div className="row-main">
                <span className="row-name">{d.name}</span>
                <span className="row-owned" aria-label={`${d.name} 보유`}>
                  {s.owned[d.id]}
                </span>
                <span className="row-sub">초당 {formatNum(instrumentRate(s, d.id))}</span>
              </div>
              <button
                type="button"
                aria-label={`${d.name} 구매`}
                disabled={s.notes.lt(cost)}
                onClick={() => game.dispatch({ type: 'buyInstrument', id: d.id })}
              >
                {formatNum(cost)} ♪
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
