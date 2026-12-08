/**
 * 악기 목록: 보이는 악기만, 보유 수·초당 생산·구매 버튼(1대·×10·최대). 열린 매니저의 켜기·끄기와 전체 구매는 목록 위에 모은다.
 * 전체 구매는 지금은 처음부터 열려 있다(나중에 자동화 해금으로 바꿀 후보, 결정 61)
 */
import { INSTRUMENTS } from '../content/instruments';
import { MANAGER_INSTRUMENTS } from '../content/milestones';
import { affordableCount, canBuyAny, instrumentCost, instrumentCostN, isInstrumentVisible } from '../core/buy';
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
      <div className="bulk-bar">
        <button type="button" disabled={!canBuyAny(s)} onClick={() => game.dispatch({ type: 'buyAll' })}>
          전체 구매
        </button>
        <span className="row-sub">악기·업그레이드를 싼 것부터 살 수 있는 만큼</span>
      </div>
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
          const cost10 = instrumentCostN(s, d.id, 10);
          const max = affordableCount(s, d.id);
          return (
            <li key={d.id} className="row">
              <div className="row-main">
                <span className="row-name">{d.name}</span>
                <span className="row-owned" aria-label={`${d.name} 보유`}>
                  {s.owned[d.id]}
                </span>
                <span className="row-sub">초당 {formatNum(instrumentRate(s, d.id))}</span>
              </div>
              <div className="buy-group">
                <button
                  type="button"
                  aria-label={`${d.name} 구매`}
                  disabled={s.notes.lt(cost)}
                  onClick={() => game.dispatch({ type: 'buyInstrument', id: d.id })}
                >
                  {formatNum(cost)} ♪
                </button>
                <button
                  type="button"
                  aria-label={`${d.name} 10대 구매`}
                  title={`10대 ${formatNum(cost10)} ♪`}
                  disabled={s.notes.lt(cost10)}
                  onClick={() => game.dispatch({ type: 'buyInstrumentMany', id: d.id, count: 10 })}
                >
                  ×10
                </button>
                <button
                  type="button"
                  aria-label={`${d.name} 최대 구매`}
                  disabled={max === 0}
                  onClick={() => game.dispatch({ type: 'buyInstrumentMany', id: d.id, count: 'max' })}
                >
                  최대{max > 0 ? ` ${max}` : ''}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
