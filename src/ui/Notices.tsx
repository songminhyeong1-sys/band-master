/** 알림: 자리 비운 동안 번 음표(1분 이상일 때), 백업을 불러왔을 때, 저장이 멈추거나 실패한 경우(새 버전 세이브·저장소 사용 불가·저장 실패) */
import { useState } from 'react';
import { formatNum } from '../core/num';
import { formatDuration } from './format';
import { useGame } from './GameContext';

export function Notices() {
  const { game, snap } = useGame();
  const [backupSeen, setBackupSeen] = useState(false);
  const [blockSeen, setBlockSeen] = useState(false);
  const o = snap.offline;
  return (
    <>
      {o && o.seconds >= 60 && (
        <div className="notice" role="status">
          자리 비운 동안({formatDuration(o.seconds)}) +{formatNum(o.gained)} ♪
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
      {snap.saveIssue === 'newer' && !blockSeen && (
        <div className="notice warn" role="status">
          더 새 버전 게임의 세이브가 있습니다. 진행을 지키기 위해 저장을 멈췄습니다. 페이지를 새로 고침해 주세요.
          <button type="button" onClick={() => setBlockSeen(true)}>
            닫기
          </button>
        </div>
      )}
      {snap.saveIssue === 'unavailable' && !blockSeen && (
        <div className="notice warn" role="status">
          브라우저 저장소를 쓸 수 없어 진행이 저장되지 않습니다.
          <button type="button" onClick={() => setBlockSeen(true)}>
            닫기
          </button>
        </div>
      )}
      {snap.saveIssue === 'failed' && !blockSeen && (
        <div className="notice warn" role="status">
          진행을 저장하지 못했습니다. 브라우저 저장 공간이 꽉 찼을 수 있습니다.
          <button type="button" onClick={() => setBlockSeen(true)}>
            닫기
          </button>
        </div>
      )}
    </>
  );
}
