/**
 * 박자 패드. 화면의 점 4개가 박을 보여 줘서 소리를 꺼도 박자를 맞출 수 있다.
 * 마우스·터치는 pointerdown, 키보드는 Space/Enter(꾹 누름 반복은 무시)로 누른다.
 */
import type { KeyboardEvent } from 'react';
import { beatInBar } from '../core/beat';
import { formatNum } from '../core/num';
import { useGame } from './GameContext';

export function BeatPad() {
  const { game, snap } = useGame();
  const s = snap.state;
  const beat = beatInBar(game.perfNow(), snap.beatOriginMs, s.song.bpm);
  const t = snap.lastTap;

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      game.dispatch({ type: 'tap' });
    }
  };

  let info = '박자에 맞춰 누르세요';
  if (t) info = t.onBeat ? `정박 ×${t.mult.toFixed(1)} · 콤보 ${t.combo} · +${formatNum(t.gain)}` : `박자 밖 ×1 · +${formatNum(t.gain)}`;

  return (
    <section className="pad-area">
      <div className="beat-dots" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={i === beat ? 'dot on' : 'dot'} />
        ))}
      </div>
      <button
        type="button"
        className={t?.onBeat ? 'pad pad-hit' : 'pad'}
        onPointerDown={() => game.dispatch({ type: 'tap' })}
        onKeyDown={onKeyDown}
      >
        박자 패드
      </button>
      <p className="pad-info">{info}</p>
      <p className="song-info">
        곡 {s.song.index + 1} · 락 · {s.song.bpm} BPM
      </p>
    </section>
  );
}
