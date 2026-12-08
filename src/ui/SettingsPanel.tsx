/** 설정: 세이브 코드(두 PC 사이 옮기기)와 통계 */
import { useState } from 'react';
import { formatNum } from '../core/num';
import { formatDuration } from './format';
import { useAudioState } from './AudioContext';
import { useGame } from './GameContext';

export function SettingsPanel() {
  const { game, snap } = useGame();
  const a = useAudioState();
  const [code, setCode] = useState('');
  const [paste, setPaste] = useState('');
  const s = snap.state;

  const onImport = () => {
    if (!paste.trim()) return;
    if (!window.confirm('지금 진행을 이 세이브 코드의 진행으로 바꿉니다. 계속할까요?')) return;
    game.dispatch({ type: 'importCode', code: paste });
  };

  return (
    <section className="settings">
      <h2>세이브 코드</h2>
      <p className="hint">회사·집 PC 사이에 진행을 옮길 때 씁니다. 코드를 만들어 복사한 뒤, 다른 PC에서 붙여넣고 불러오세요.</p>
      <button type="button" onClick={() => setCode(game.exportCode())}>
        세이브 코드 만들기
      </button>
      {code && (
        <div className="code-box">
          <textarea readOnly value={code} aria-label="내 세이브 코드" rows={3} onFocus={(e) => e.currentTarget.select()} />
          <button type="button" onClick={() => void navigator.clipboard?.writeText(code)}>
            복사
          </button>
        </div>
      )}
      <textarea value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="세이브 코드 붙여넣기" rows={3} placeholder="BM1.…" />
      <button type="button" onClick={onImport}>
        불러오기
      </button>
      {snap.importError && (
        <p role="alert" className="error">
          {snap.importError}
        </p>
      )}

      {a && (
        <>
          <h2>소리</h2>
          <label>
            <input type="checkbox" checked={a.state.settings.muted} onChange={(e) => a.audio.setMuted(e.target.checked)} /> 음소거
          </label>
          <label>
            볼륨{' '}
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(a.state.settings.volume * 100)}
              onChange={(e) => a.audio.setVolume(Number(e.target.value) / 100)}
            />
          </label>
          <p className="hint">
            지금 소리:{' '}
            {a.state.audioFailed
              ? '이 브라우저에서는 소리를 낼 수 없음'
              : a.state.backendKind === 'gm'
                ? '실제 악기'
                : a.state.backendKind === 'synth'
                  ? a.state.gmFailed
                    ? '가벼운 신스(실제 악기를 불러오지 못함)'
                    : '가벼운 신스(실제 악기 불러오는 중)'
                  : '아직 시작 안 함'}
          </p>
        </>
      )}

      <h2>통계</h2>
      <dl className="stats">
        <dt>지금까지 번 음표</dt>
        <dd>{formatNum(s.totalEarned)}</dd>
        <dt>완성한 곡</dt>
        <dd>{s.songsCompleted}</dd>
        <dt>게임 시간</dt>
        <dd>{formatDuration(s.playTimeSec)}</dd>
        {s.albumsReleased >= 1 && (
          <>
            <dt>발매한 앨범</dt>
            <dd>{s.albumsReleased}</dd>
            <dt>팬</dt>
            <dd>{formatNum(s.fans)}</dd>
          </>
        )}
      </dl>

      <h2>출처</h2>
      <p className="hint">악기 소리: GeneralUser GS (S. Christian Collins)</p>
      <p className="hint">SF2 재생: spessasynth_core (Apache-2.0)</p>
    </section>
  );
}
