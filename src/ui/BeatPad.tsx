/**
 * 박자 패드. 화면의 점 4개가 박을 보여 줘서 소리를 꺼도 박자를 맞출 수 있다.
 * 마우스·터치는 pointerdown, 키보드는 Space/Enter(꾹 누름 반복은 무시)로 누른다.
 */
import { memo, useEffect, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { beatInBar } from '../core/beat';
import { formatNum } from '../core/num';
import { OFF_BEAT_MULT } from '../core/tap';
import { isUnlocked } from '../core/unlocks';
import { useAudio } from './AudioContext';
import { useGame, useGameInstance } from './GameContext';

/** 박 점 4개. 50ms 루프와 무관하게 화면 프레임(rAF)마다 박을 계산하고, 박 번호가 바뀔 때만 다시 그린다 */
const BeatDots = memo(function BeatDots() {
  const game = useGameInstance();
  const current = () => {
    const { beatOriginMs, state } = game.getSnapshot();
    return beatInBar(game.perfNow(), beatOriginMs, state.song.bpm);
  };
  const [beat, setBeat] = useState(current);
  useEffect(() => {
    let id = 0;
    const loop = () => {
      setBeat(current());
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
    // current는 game만 읽는다
  }, [game]);
  return (
    <div className="beat-dots" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={i === beat ? 'dot on' : 'dot'} />
      ))}
    </div>
  );
});

export function BeatPad() {
  const { game, snap } = useGame();
  const audio = useAudio();
  const s = snap.state;
  const t = snap.lastTap;

  // 마우스는 왼쪽 버튼만(오른쪽·가운데 버튼 무시)
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    audio?.unlock(); // 사용자 동작 안이어야 소리가 시작된다
    game.dispatch({ type: 'tap', atMs: e.timeStamp });
  };

  // 터치 기기는 pointerup(손을 뗄 때)에야 소리 잠금이 풀리는 브라우저가 있어 한 번 더 부른다(친 것으로 세지는 않는다)
  const onPointerUp = () => {
    audio?.unlock();
  };

  // pointerdown·키 입력을 거치지 않은 클릭(보조 기기 등)만 친다. 마우스·터치 클릭은 detail > 0
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail === 0) {
      audio?.unlock();
      game.dispatch({ type: 'tap', atMs: e.timeStamp });
    }
  };

  // Space는 keyup에서 click이 따로 나는 브라우저가 있어 막는다
  const onKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ') e.preventDefault();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      audio?.unlock();
      game.dispatch({ type: 'tap', atMs: e.timeStamp });
    }
  };

  let info = '박자에 맞춰 누르세요';
  if (t) info = t.onBeat ? `정박 ×${t.mult.toFixed(1)} · 콤보 ${t.combo} · +${formatNum(t.gain)}` : `박자 밖 ×${OFF_BEAT_MULT} · +${formatNum(t.gain)}`;

  return (
    <section className="pad-area">
      <BeatDots />
      <button
        type="button"
        className={t?.onBeat ? 'pad pad-hit' : 'pad'}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onClick={onClick}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
      >
        박자 패드
      </button>
      <p className="pad-info">{info}</p>
      {isUnlocked(s, 'looper') && (
        <p className={snap.looperActive ? 'looper on' : 'looper'}>
          {snap.looperActive ? `루퍼 ●(${snap.looperBeats}박 반복)` : '루퍼: 한 마디 쳐서 녹음'}
        </p>
      )}
    </section>
  );
}
