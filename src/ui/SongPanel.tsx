/** 곡 진행 막대(로그 눈금)와 곡 완성 버튼 */
import { formatNum } from '../core/num';
import { canCompleteSong, songGoal, songPoints } from '../core/song';
import { useGame } from './GameContext';

export function SongPanel() {
  const { game, snap } = useGame();
  const s = snap.state;
  const goal = songGoal(s);
  const ready = canCompleteSong(s);
  const pct = Math.min(100, (Math.max(0, s.songEarned.add(1).log10()) / goal.log10()) * 100);

  return (
    <section className="song-panel">
      <div className="song-progress" role="progressbar" aria-label="곡 진행" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(pct)}>
        <div className="song-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="song-progress-text">
        이번 곡 {formatNum(s.songEarned)} / {formatNum(goal)} ♪
      </p>
      <button type="button" className="primary" disabled={!ready} onClick={() => game.dispatch({ type: 'completeSong' })}>
        {ready ? `곡 완성 (+${formatNum(songPoints(s))} 작곡 포인트)` : '곡 완성'}
      </button>
      {ready && <p className="hint">곡을 완성하면 음표·악기·업그레이드가 처음으로 돌아가고 작곡 포인트를 받습니다.</p>}
    </section>
  );
}
