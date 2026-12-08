/** 개발 빌드에서만 보이는 도구: 시간 빨리 감기, 음표 지급 */
import { D, formatNum } from '../core/num';
import type { GenreId } from '../content/genres';
import { useAudio } from './AudioContext';
import { useGame } from './GameContext';

export function DevPanel() {
  const { game, snap } = useGame();
  const audio = useAudio();
  if (!import.meta.env.DEV) return null;
  return (
    <details className="dev">
      <summary>개발 도구</summary>
      <div>
        속도:
        {[1, 10, 100].map((n) => (
          <button key={n} type="button" aria-pressed={snap.speed === n} onClick={() => game.dispatch({ type: 'devSpeed', speed: n })}>
            ×{n}
          </button>
        ))}
      </div>
      <div>
        음표:
        {[1e3, 1e6, 1e9].map((n) => (
          <button key={n} type="button" onClick={() => game.dispatch({ type: 'devAddNotes', amount: n })}>
            +{formatNum(D(n))}
          </button>
        ))}
      </div>
      {audio && (
        <div>
          <label>
            잼 장르:{' '}
            <select defaultValue="" onChange={(e) => audio.setDevGenre((e.target.value || null) as GenreId | null)}>
              <option value="">게임대로</option>
              <option value="rock">락</option>
              <option value="blues">블루스</option>
            </select>
          </label>
        </div>
      )}
    </details>
  );
}
