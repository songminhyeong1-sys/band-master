/** 곡 정보(번호·장르·키·BPM·지금 진행), 진행 막대(로그 눈금), 곡 완성 버튼, 다음 곡 장르 */
import { GENRE_RULES } from '../content/genreRules';
import { formatNum } from '../core/num';
import { canCompleteSong, songGoal, songMusicOf, songPoints } from '../core/song';
import { isUnlocked, unlockedGenres } from '../core/unlocks';
import { parseNumeral } from '../music/chord';
import { nameOf } from '../music/pitch';
import { useGame } from './GameContext';

export function SongPanel() {
  const { game, snap } = useGame();
  const s = snap.state;
  const goal = songGoal(s);
  const ready = canCompleteSong(s);
  const pct = Math.min(100, (Math.max(0, s.songEarned.add(1).log10()) / goal.log10()) * 100);
  const music = songMusicOf(s);
  // 마디마다 코드 이름(마디에 코드가 둘이면 "/"로 붙인다)
  const chords = music.progression.bars.map((bar) => bar.map((n) => parseNumeral(n, music.keyPc).symbol).join('/')).join(' · ');

  return (
    <section className="song-panel">
      <p className="song-info">
        곡 {s.song.index + 1} · {GENRE_RULES[s.genre].name} · 키 {nameOf(music.keyPc)} · {s.song.bpm} BPM
      </p>
      <p className="chords" aria-label="지금 진행">
        {chords}
      </p>
      <div className="song-progress" role="progressbar" aria-label="곡 진행" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(pct)}>
        <div className="song-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="song-progress-text">
        이번 곡 {formatNum(s.songEarned)} / {formatNum(goal)} ♪
      </p>
      <button type="button" className="primary" disabled={!ready} onClick={() => game.dispatch({ type: 'completeSong' })}>
        곡 완성
      </button>
      {ready && <span className="points-hint"> 받을 작곡 포인트 +{formatNum(songPoints(s))}</span>}
      {ready && <p className="hint">곡을 완성하면 음표·악기·업그레이드가 처음으로 돌아가고 작곡 포인트를 받습니다.</p>}
      {isUnlocked(s, 'selection') && (
        <label className="next-genre">
          다음 곡:{' '}
          <select value={s.nextGenre} onChange={(e) => game.dispatch({ type: 'chooseGenre', genre: e.target.value as typeof s.nextGenre })}>
            {unlockedGenres(s).map((g) => (
              <option key={g} value={g}>
                {GENRE_RULES[g].name}
              </option>
            ))}
          </select>
        </label>
      )}
    </section>
  );
}
