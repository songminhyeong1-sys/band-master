/** 악기 목록: 보이는 악기만, 보유 수·초당 생산·가격 버튼. 열린 매니저의 켜기·끄기는 목록 위에 한데 모은다 */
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
  // 맡은 악기가 곡 처음이라 아직 안 보여도 토글은 보이게 목록과 따로 둔다
  const managers = MANAGERS.filter((m) => isUnlocked(s, m));
  return (
    <>
      {managers.length > 0 && (
        <div className="managers">
          {managers.map((m) => {
            const label = MANAGER_INSTRUMENTS[m].map((i) => INSTRUMENTS.find((x) => x.id === i)!.name).join('·');
            return (
              <label key={m} className="manager">
                <input type="checkbox" checked={s.managers[m]} onChange={(e) => game.dispatch({ type: 'toggleManager', id: m, on: e.target.checked })} />
                <span>{label} 매니저</span>
                <span className="row-sub">{s.managers[m] ? '켜짐' : '꺼짐'}</span>
              </label>
            );
          })}
        </div>
      )}
      <ul className="list">
        {INSTRUMENTS.filter((d) => isInstrumentVisible(s, d.id)).map((d) => {
          const cost = instrumentCost(s, d.id);
          return (
            <li key={d.id} className="row">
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
            </li>
          );
        })}
      </ul>
    </>
  );
}
