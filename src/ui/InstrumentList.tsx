/** 악기 목록: 보이는 악기만, 보유 수·초당 생산·가격 버튼 */
import { INSTRUMENTS } from '../content/instruments';
import { instrumentCost, isInstrumentVisible } from '../core/buy';
import { formatNum } from '../core/num';
import { instrumentRate } from '../core/production';
import { useGame } from './GameContext';

export function InstrumentList() {
  const { game, snap } = useGame();
  const s = snap.state;
  return (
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
  );
}
