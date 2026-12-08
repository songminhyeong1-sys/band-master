/** 화면 배치: 위 자원, 왼쪽 패드·곡, 오른쪽 탭(악기·업그레이드·작곡·선곡·앨범·설정, 안 열린 탭은 숨김) */
import { useState } from 'react';
import { AlbumTab } from './AlbumTab';
import { BeatPad } from './BeatPad';
import { CompositionTab } from './CompositionTab';
import { DevPanel } from './DevPanel';
import { EndingModal } from './EndingModal';
import { InstrumentList } from './InstrumentList';
import { Notices } from './Notices';
import { SelectionTab } from './SelectionTab';
import { SettingsPanel } from './SettingsPanel';
import { SongPanel } from './SongPanel';
import type { GameState } from '../core/state';
import { isUnlocked } from '../core/unlocks';
import { TopBar } from './TopBar';
import { useGame } from './GameContext';
import { UpgradeList } from './UpgradeList';

type Tab = 'instruments' | 'upgrades' | 'composition' | 'selection' | 'album' | 'settings';

/** 안 열린 탭은 숨긴다: 작곡은 곡 1개 완성 뒤, 선곡·앨범은 해금 뒤 */
const TABS: { id: Tab; label: string; open: (s: GameState) => boolean }[] = [
  { id: 'instruments', label: '악기', open: () => true },
  { id: 'upgrades', label: '업그레이드', open: () => true },
  { id: 'composition', label: '작곡', open: (s) => s.songsCompleted >= 1 },
  { id: 'selection', label: '선곡', open: (s) => isUnlocked(s, 'selection') },
  { id: 'album', label: '앨범', open: (s) => isUnlocked(s, 'albumTab') },
  { id: 'settings', label: '설정', open: () => true },
];

export function App() {
  const { snap } = useGame();
  const [picked, setTab] = useState<Tab>('instruments');
  const tabs = TABS.filter((t) => t.open(snap.state));
  // 고른 탭이 (세이브 교체 등으로) 닫혔으면 악기 탭으로. 고른 값도 바꿔 그 탭이 다시 열릴 때 저절로 돌아가지 않게 한다
  const tab = tabs.some((t) => t.id === picked) ? picked : 'instruments';
  if (tab !== picked) setTab(tab);
  return (
    <div className="app">
      <TopBar />
      <Notices />
      <main className="main">
        <div className="left">
          <BeatPad />
          <SongPanel />
        </div>
        <div className="right">
          <nav className="tabs" role="tablist">
            {tabs.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </nav>
          <div role="tabpanel">
            {tab === 'instruments' && <InstrumentList />}
            {tab === 'upgrades' && <UpgradeList />}
            {tab === 'composition' && <CompositionTab />}
            {tab === 'selection' && <SelectionTab />}
            {tab === 'album' && <AlbumTab />}
            {tab === 'settings' && <SettingsPanel />}
          </div>
        </div>
      </main>
      <DevPanel />
      <EndingModal />
    </div>
  );
}
