/** 개발 빌드에서만 보이는 도구: 시간 빨리 감기, 음표·작곡 포인트·팬·곡 수·앨범 수 지급 */
import { D, formatNum } from '../core/num';
import { GENRES, GENRE_IDS, type GenreId } from '../content/genres';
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
      <div>
        <button type="button" onClick={() => game.dispatch({ type: 'devAdd', what: 'cp', amount: 10 })}>
          +작곡 포인트 10
        </button>
        <button type="button" onClick={() => game.dispatch({ type: 'devAdd', what: 'fans', amount: 10 })}>
          +팬 10
        </button>
        <button type="button" onClick={() => game.dispatch({ type: 'devAdd', what: 'songs', amount: 1 })}>
          +곡 수 1
        </button>
        <button type="button" onClick={() => game.dispatch({ type: 'devAdd', what: 'albums', amount: 1 })}>
          +앨범 1
        </button>
      </div>
      {audio && (
        <div>
          <label>
            잼 장르:{' '}
            <select defaultValue="" onChange={(e) => audio.setDevGenre((e.target.value || null) as GenreId | null)}>
              <option value="">게임대로</option>
              {GENRE_IDS.map((g) => (
                <option key={g} value={g}>
                  {GENRES[g].name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </details>
  );
}
