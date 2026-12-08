/** 알림: 새 마일스톤(해금) 안내, 자리 비운 동안 번 음표·완성한 곡(1분 이상일 때), 백업을 불러왔을 때, 저장이 멈추거나 실패한 경우(새 버전 세이브·저장소 사용 불가·저장 실패) */
import { useState } from 'react';
import type { FeatureId } from '../content/milestones';
import { formatNum } from '../core/num';
import { formatDuration } from './format';
import type { Snapshot } from './game';
import { useGame } from './GameContext';

const SAVE_ISSUE_TEXT = {
  newer: '더 새 버전 게임의 세이브가 있습니다. 진행을 지키기 위해 저장을 멈췄습니다. 페이지를 새로 고침해 주세요.',
  unavailable: '브라우저 저장소를 쓸 수 없어 진행이 저장되지 않습니다.',
  failed: '진행을 저장하지 못했습니다. 브라우저 저장 공간이 꽉 찼을 수 있습니다.',
} as const;

/** 해금되면 새로 보이는 탭의 이름(곡 1 마일스톤은 선곡과 함께 작곡 탭도 열린다) */
const NEW_TAB: Partial<Record<FeatureId, readonly string[]>> = { selection: ['작곡', '선곡'], albumTab: ['앨범'] };

export function Notices() {
  const { game, snap } = useGame();
  const [backupSeen, setBackupSeen] = useState(false);
  // 닫은 종류만 숨긴다(다른 종류의 경고가 새로 생기면 다시 보인다)
  const [dismissed, setDismissed] = useState<Snapshot['saveIssue']>(null);
  const o = snap.offline;
  const m = snap.pendingNotices[0];
  // 알림 문구가 이미 그 탭을 말하면("앨범 탭이 열렸습니다") 덧붙이지 않는다
  const tabs = m ? m.features.flatMap((f) => NEW_TAB[f] ?? []).filter((t) => !m.text.includes(`${t} 탭`)) : [];
  return (
    <>
      {m && (
        <div className="notice" role="status">
          <span>
            {m.text}
            {tabs.length > 0 && ` (새 탭: ${tabs.join('·')})`}
          </span>
          <button type="button" onClick={() => game.dispatch({ type: 'dismissNotice' })}>
            닫기
          </button>
        </div>
      )}
      {o && o.seconds >= 60 && (
        <div className="notice" role="status">
          자리 비운 동안({formatDuration(o.seconds)}) +{formatNum(o.gained)} ♪{o.songs > 0 && ` · 곡 ${o.songs}개 완성`}
          <button type="button" onClick={() => game.dispatch({ type: 'dismissOffline' })}>
            닫기
          </button>
        </div>
      )}
      {snap.loadSource === 'backup' && !backupSeen && (
        <div className="notice warn" role="status">
          저장이 깨져 있어 직전 백업을 불러왔습니다.
          <button type="button" onClick={() => setBackupSeen(true)}>
            닫기
          </button>
        </div>
      )}
      {snap.saveIssue && snap.saveIssue !== dismissed && (
        <div className="notice warn" role="status">
          {SAVE_ISSUE_TEXT[snap.saveIssue]}
          <button type="button" onClick={() => setDismissed(snap.saveIssue)}>
            닫기
          </button>
        </div>
      )}
    </>
  );
}
