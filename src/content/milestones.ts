/** 곡·앨범 마일스톤 → 해금 기능. */
import type { InstrumentId } from './instruments';

export type FeatureId =
  | 'selection' | 'looper' | 'managerRhythm' | 'managerHarmony' | 'managerLead' | 'autoUpgrades'
  | 'albumTab' | 'autoComplete' | 'pedalSlot1' | 'pedalSlot2' | 'pedalSlot3' | 'ending';

export interface Milestone {
  by: 'songs' | 'albums';
  at: number;
  features: readonly FeatureId[];
  /** 알림 문구 */
  text: string;
}

export const MILESTONES: readonly Milestone[] = [
  { by: 'songs', at: 1, features: ['selection'], text: '선곡이 열렸습니다 — 블루스를 고를 수 있어요' },
  { by: 'songs', at: 3, features: ['looper'], text: '루퍼 페달: 친 마디를 녹음해 반복합니다' },
  { by: 'songs', at: 5, features: ['managerRhythm'], text: '매니저: 드럼·베이스를 자동으로 삽니다' },
  { by: 'songs', at: 7, features: ['managerHarmony'], text: '매니저: 리듬기타·키보드를 자동으로 삽니다' },
  { by: 'songs', at: 9, features: ['managerLead', 'autoUpgrades'], text: '매니저: 리드기타와 업그레이드를 자동으로 삽니다' },
  { by: 'songs', at: 10, features: ['albumTab'], text: '앨범 탭이 열렸습니다' },
  { by: 'albums', at: 1, features: ['autoComplete', 'pedalSlot1'], text: '펑크·페달 슬롯 1·자동 곡 완성이 열렸습니다' },
  { by: 'albums', at: 2, features: ['pedalSlot2'], text: '메탈·페달 슬롯 2가 열렸습니다' },
  { by: 'albums', at: 3, features: ['pedalSlot3'], text: '재즈·페달 슬롯 3이 열렸습니다' },
  { by: 'albums', at: 5, features: ['ending'], text: 'v1 엔딩!' },
];

/** 매니저 → 맡은 악기 */
export const MANAGER_INSTRUMENTS: Record<'managerRhythm' | 'managerHarmony' | 'managerLead', readonly InstrumentId[]> = {
  managerRhythm: ['drums', 'bass'],
  managerHarmony: ['rhythm', 'keys'],
  managerLead: ['lead'],
};
