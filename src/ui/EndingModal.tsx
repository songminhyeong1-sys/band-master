/** v1 엔딩: 앨범 5장 발매 뒤 한 번 뜨는 화면(통계와 다음 업데이트 예고). 계속하기에 초점, Escape로 닫는다 */
import { useEffect } from 'react';
import { isUnlocked } from '../core/unlocks';
import { formatDuration } from './format';
import { useGame } from './GameContext';

const NEXT_UPDATES = ['도전 곡', '곡 아카이브(플레이리스트)', '3층 프레스티지: 월드 투어', '밴드 멤버'];

export function EndingModal() {
  const { game, snap } = useGame();
  const s = snap.state;
  const open = isUnlocked(s, 'ending') && !s.endingSeen;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') game.dispatch({ type: 'dismissEnding' });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, game]);
  if (!open) return null;
  return (
    <div className="modal-back">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ending-title">
        <h2 id="ending-title">v1 엔딩: 앨범 5장 발매!</h2>
        <dl className="stats">
          <dt>완성한 곡</dt>
          <dd>{s.songsCompleted}곡</dd>
          <dt>발매한 앨범</dt>
          <dd>{s.albumsReleased}장</dd>
          <dt>게임 시간</dt>
          <dd>{formatDuration(s.playTimeSec)}</dd>
        </dl>
        <h3>다음 업데이트 예고</h3>
        <ol>
          {NEXT_UPDATES.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ol>
        <button type="button" className="primary" autoFocus onClick={() => game.dispatch({ type: 'dismissEnding' })}>
          계속하기
        </button>
      </div>
    </div>
  );
}
