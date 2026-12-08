/** 화면 배치: 위 자원, 왼쪽 패드·곡, 오른쪽 탭(악기·업그레이드·설정) */
import { useState } from 'react';
import { BeatPad } from './BeatPad';
import { DevPanel } from './DevPanel';
import { InstrumentList } from './InstrumentList';
import { Notices } from './Notices';
import { SettingsPanel } from './SettingsPanel';
import { SongPanel } from './SongPanel';
import { TopBar } from './TopBar';
import { UpgradeList } from './UpgradeList';

type Tab = 'instruments' | 'upgrades' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'instruments', label: '악기' },
  { id: 'upgrades', label: '업그레이드' },
  { id: 'settings', label: '설정' },
];

export function App() {
  const [tab, setTab] = useState<Tab>('instruments');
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
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </nav>
          <div role="tabpanel">
            {tab === 'instruments' && <InstrumentList />}
            {tab === 'upgrades' && <UpgradeList />}
            {tab === 'settings' && <SettingsPanel />}
          </div>
        </div>
      </main>
      <DevPanel />
    </div>
  );
}
