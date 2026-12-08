/**
 * 브라우저 저장소(localStorage)에 저장·불러오기. 저장할 때마다 직전 저장을 백업 칸에 옮겨 두고,
 * 현재 저장이 깨졌으면 백업을 불러온다. 깨진 상태는 저장하지 않는다.
 */
import { initialState, isStateFinite, type GameState } from '../core/state';
import { fromJSON, toJSON } from './serialize';

export const SAVE_KEY = 'band-master-save';
export const BACKUP_KEY = 'band-master-save-backup';

export type LoadSource = 'main' | 'backup' | 'new';

export interface Loaded {
  state: GameState;
  savedAt: number | null;
  source: LoadSource;
}

function isReadable(text: string): boolean {
  try {
    fromJSON(text);
    return true;
  } catch {
    return false;
  }
}

export function saveGame(storage: Storage, s: GameState, now: number): void {
  if (!isStateFinite(s)) return;
  const prev = storage.getItem(SAVE_KEY);
  if (prev !== null && isReadable(prev)) storage.setItem(BACKUP_KEY, prev);
  storage.setItem(SAVE_KEY, toJSON(s, now));
}

export function loadGame(storage: Storage): Loaded {
  const candidates = [
    [SAVE_KEY, 'main'],
    [BACKUP_KEY, 'backup'],
  ] as const;
  for (const [key, source] of candidates) {
    const text = storage.getItem(key);
    if (text === null) continue;
    try {
      return { ...fromJSON(text), source };
    } catch {
      // 다음 후보로
    }
  }
  return { state: initialState(), savedAt: null, source: 'new' };
}
