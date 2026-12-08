/** 선곡 탭: 다음 곡 장르 고르기, 장르별 숙련도, 완성한 곡 기록 */
import { GAME_GENRE_IDS, GENRE_RULES, type GameGenreId } from '../content/genreRules';
import { INSTRUMENTS } from '../content/instruments';
import { isGenreUnlocked } from '../core/unlocks';
import { nameOf } from '../music/pitch';
import { useGame } from './GameContext';

/** 진행이 새로 나오는 숙련도(그 장르로 완성한 곡 수) */
const TIERS = [1, 3, 6] as const;

function unlockText(g: GameGenreId): string {
  const u = GENRE_RULES[g].unlock;
  const parts: string[] = [];
  if (u.songs) parts.push(`곡 ${u.songs}개 완성`);
  if (u.albums) parts.push(`앨범 ${u.albums}장 발매`);
  return parts.join(' · ');
}

function masteryText(m: number): string {
  const next = TIERS.find((t) => t > m);
  return next === undefined ? '모든 진행이 열렸습니다' : `다음 진행 단계까지 ${next - m}곡`;
}

export function SelectionTab() {
  const { game, snap } = useGame();
  const s = snap.state;
  const recent = s.history.slice(-20).reverse();
  return (
    <section>
      <p className="hint">다음 곡의 장르를 고릅니다. 곡 목표가 커지는 만큼 작곡 포인트도 늘어납니다.</p>
      <ul className="list">
        {GAME_GENRE_IDS.map((g) => {
          const r = GENRE_RULES[g];
          if (!isGenreUnlocked(s, g)) {
            return (
              <li key={g} className="card locked">
                <span className="row-name">{r.name}</span>
                <span className="row-sub">잠김 — {unlockText(g)}</span>
              </li>
            );
          }
          const chosen = s.nextGenre === g;
          const boosts = INSTRUMENTS.filter((i) => r.boosts[i.id]).map((i) => `${i.name} ×${r.boosts[i.id]}`);
          return (
            <li key={g} className={chosen ? 'card chosen' : 'card'}>
              <div className="card-head">
                <span className="row-name">{r.name}</span>
                <button type="button" aria-label={`${r.name} 고르기`} aria-pressed={chosen} disabled={chosen} onClick={() => game.dispatch({ type: 'chooseGenre', genre: g })}>
                  {chosen ? '선택됨' : '고르기'}
                </button>
              </div>
              <span className="row-sub">{r.feel}</span>
              <span className="row-sub">
                곡 목표 ×{r.goalMult} · 포인트 ×{r.pointMult}
              </span>
              <span className="row-sub">강해지는 악기: {boosts.length > 0 ? boosts.join(', ') : '없음'}</span>
              <span className="row-sub">
                완성 {s.mastery[g]}곡 · {masteryText(s.mastery[g])}
              </span>
            </li>
          );
        })}
      </ul>
      <h2 className="sub-title">완성한 곡</h2>
      {recent.length === 0 ? (
        <p className="empty">아직 완성한 곡이 없습니다.</p>
      ) : (
        <ul className="history">
          {recent.map((h) => (
            <li key={`${h.index}-${h.completedAt}`}>
              곡 {h.index + 1} · {GENRE_RULES[h.genre].name} · {nameOf(h.keyPc)} · {h.progressionId} · {h.bpm} BPM · +{h.points} 포인트 ·{' '}
              {new Date(h.completedAt).toLocaleDateString('ko-KR')}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
