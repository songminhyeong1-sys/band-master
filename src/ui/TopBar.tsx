/** 위쪽 자원 표시: 음표·초당 생산, 곡을 하나라도 완성했으면 작곡 포인트, 앨범을 냈으면 팬 */
import { formatNum } from '../core/num';
import { totalRate } from '../core/production';
import { useAudioState } from './AudioContext';
import { useGame } from './GameContext';

export function TopBar() {
  const { snap } = useGame();
  const a = useAudioState();
  const s = snap.state;
  return (
    <header className="topbar">
      <h1 className="title">Band Master</h1>
      <div className="res">
        <span className="res-label">♪ 음표</span>
        <span className="res-value" aria-label="음표">
          {formatNum(s.notes)}
        </span>
        <span className="res-rate">초당 {formatNum(totalRate(s))}</span>
      </div>
      {s.songsCompleted > 0 && (
        <div className="res">
          <span className="res-label">작곡 포인트</span>
          <span className="res-value" aria-label="작곡 포인트">
            {formatNum(s.compositionPoints)}
          </span>
        </div>
      )}
      {s.albumsReleased > 0 && (
        <div className="res">
          <span className="res-label">팬</span>
          <span className="res-value" aria-label="팬">
            {formatNum(s.fans)}
          </span>
        </div>
      )}
      {a && (
        <button
          type="button"
          className="sound-toggle"
          aria-label={a.state.settings.muted ? '소리 켜기' : '소리 끄기'}
          title={a.state.started ? undefined : '패드를 누르면 잼이 시작됩니다'}
          onClick={() => {
            a.audio.unlock();
            a.audio.setMuted(!a.state.settings.muted);
          }}
        >
          {a.state.settings.muted ? '🔇 소리 켜기' : '🔊 소리 끄기'}
        </button>
      )}
    </header>
  );
}
