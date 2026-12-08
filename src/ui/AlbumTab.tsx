/** 앨범 탭: 앨범 발매, 이펙터 페달(팬으로 올리고 슬롯에 장착), 자동 곡 완성 설정 */
import { useEffect, useState } from 'react';
import { ALBUM_SONGS_REQUIRED } from '../content/balance';
import { GENRE_RULES } from '../content/genreRules';
import { PEDAL_IDS, PEDAL_MAX_LEVEL, PEDALS, pedalCost } from '../content/pedals';
import { albumFans, canReleaseAlbum } from '../core/album';
import { D, formatNum } from '../core/num';
import { canBuyPedal } from '../core/pedals';
import { isUnlocked, pedalSlots } from '../core/unlocks';
import { useGame } from './GameContext';

/** 1 이상 정수 글자면 그 수, 아니면(빈칸·0·소수·음수) null */
function parseMinPoints(text: string): number | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

function AutoComplete() {
  const { game, snap } = useGame();
  const ac = snap.state.autoComplete;
  // 입력 중인 글자는 따로 둔다: 1 이상 정수일 때만 게임에 보내고, 칸을 비우거나 0을 쳐도 게임 값은 그대로
  const [text, setText] = useState(String(ac.minPoints));
  // 밖에서 값이 바뀌면(세이브 불러오기 등) 입력칸도 맞춘다(지금 글자가 이미 그 값이면 그대로 둔다)
  useEffect(() => setText((t) => (parseMinPoints(t) === ac.minPoints ? t : String(ac.minPoints))), [ac.minPoints]);
  return (
    <div className="card">
      <label className="check">
        <input type="checkbox" checked={ac.enabled} onChange={(e) => game.dispatch({ type: 'setAutoComplete', enabled: e.target.checked, minPoints: ac.minPoints })} />
        자동 곡 완성
      </label>
      <label className="row-sub">
        받을 작곡 포인트가{' '}
        <input
          type="number"
          min={1}
          step={1}
          value={text}
          aria-label="자동 곡 완성 최소 포인트"
          onChange={(e) => {
            setText(e.target.value);
            const n = parseMinPoints(e.target.value);
            if (n !== null) game.dispatch({ type: 'setAutoComplete', enabled: ac.enabled, minPoints: n });
          }}
          onBlur={() => setText(String(ac.minPoints))}
        />{' '}
        이상이면 곡을 자동으로 완성합니다
      </label>
    </div>
  );
}

export function AlbumTab() {
  const { game, snap } = useGame();
  const s = snap.state;
  const slots = pedalSlots(s);
  const ready = canReleaseAlbum(s);

  const onRelease = () => {
    if (!window.confirm('앨범을 발매합니다. 음표·악기·업그레이드와 작곡 포인트·트리가 초기화되고 새 곡을 시작합니다. 계속할까요?')) return;
    game.dispatch({ type: 'releaseAlbum' });
  };

  return (
    <section>
      <div className="card">
        <p>
          이번 앨범 <strong>{s.album.songs}</strong>/{ALBUM_SONGS_REQUIRED}곡
        </p>
        <p className="row-sub">쓴 장르: {s.album.genresUsed.length > 0 ? s.album.genresUsed.map((g) => GENRE_RULES[g].name).join(', ') : '없음'}</p>
        <p className="row-sub">받을 팬: +{formatNum(albumFans(s))}</p>
        <button type="button" className="primary" disabled={!ready} onClick={onRelease}>
          앨범 발매
        </button>
      </div>

      <h2 className="sub-title">
        이펙터 페달 <span className="row-sub">팬 {formatNum(s.fans)} · 슬롯 {s.equipped.length}/{slots}</span>
      </h2>
      {slots === 0 && <p className="hint">앨범을 처음 발매하면 페달 슬롯이 열립니다.</p>}
      <ul className="list">
        {PEDAL_IDS.map((id) => {
          const lv = s.pedals[id];
          const def = PEDALS[id];
          const on = s.equipped.includes(id);
          const maxed = lv >= PEDAL_MAX_LEVEL;
          return (
            <li key={id} className="card">
              <div className="card-head">
                <span className="row-name">
                  {def.name} <span className="row-owned">Lv {lv}</span>
                </span>
                <span className="btn-group">
                  <button type="button" aria-label={`${def.name} 구매`} disabled={!canBuyPedal(s, id)} onClick={() => game.dispatch({ type: 'buyPedal', id })}>
                    {maxed ? '최대' : `${formatNum(D(pedalCost(id, lv)))} 팬`}
                  </button>
                  {on ? (
                    <button type="button" aria-label={`${def.name} 해제`} onClick={() => game.dispatch({ type: 'unequipPedal', id })}>
                      해제
                    </button>
                  ) : (
                    <button type="button" aria-label={`${def.name} 장착`} disabled={lv < 1 || s.equipped.length >= slots} onClick={() => game.dispatch({ type: 'equipPedal', id })}>
                      장착
                    </button>
                  )}
                </span>
              </div>
              <span className="row-sub">{lv === 0 ? `${def.desc(1)} (Lv 1 기준)` : maxed ? def.desc(lv) : `현재 ${def.desc(lv)} → 다음 ${def.desc(lv + 1)}`}</span>
            </li>
          );
        })}
      </ul>

      {isUnlocked(s, 'autoComplete') && (
        <>
          <h2 className="sub-title">자동화</h2>
          <AutoComplete />
        </>
      )}
    </section>
  );
}
