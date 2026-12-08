/**
 * 브라우저 저장소(localStorage)에 저장·불러오기. 저장할 때마다 직전 저장을 백업 칸에 옮겨 두고,
 * 현재 저장이 깨졌으면 백업을 불러온다. 깨진 상태는 저장하지 않는다.
 */
import { initialState, isStateFinite, type GameState } from '../core/state';
import { NewerVersionError, fromJSON, toJSON } from './serialize';

export const SAVE_KEY = 'band-master-save';
export const BACKUP_KEY = 'band-master-save-backup';
/** 읽을 수 없어 덮어쓰기 직전에 따로 보존한 저장 */
export const BROKEN_KEY = 'band-master-save-broken';

export type LoadSource = 'main' | 'backup' | 'new' | 'newer' | 'unavailable';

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

/** 저장하면 true. 저장소 오류(꽉 참·막힘)는 던지지 않고 false */
export function saveGame(storage: Storage, s: GameState, now: number): boolean {
  if (!isStateFinite(s)) return false;
  try {
    const prev = storage.getItem(SAVE_KEY);
    if (prev !== null) {
      // 읽을 수 없는 저장은 덮어쓰기 전에 따로 보존한다
      if (isReadable(prev)) storage.setItem(BACKUP_KEY, prev);
      else storage.setItem(BROKEN_KEY, prev);
    }
    storage.setItem(SAVE_KEY, toJSON(s, now));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(storage: Storage): Loaded {
  const candidates = [
    [SAVE_KEY, 'main'],
    [BACKUP_KEY, 'backup'],
  ] as const;
  try {
    for (const [key, source] of candidates) {
      const text = storage.getItem(key);
      if (text === null) continue;
      try {
        return { ...fromJSON(text), source };
      } catch (e) {
        // 더 새 버전 세이브는 깨진 것이 아니다 — 덮어쓰지 않도록 알린다
        if (e instanceof NewerVersionError) return { state: initialState(), savedAt: null, source: 'newer' };
        // 그 밖에는 다음 후보로
      }
    }
  } catch {
    return { state: initialState(), savedAt: null, source: 'unavailable' };
  }
  return { state: initialState(), savedAt: null, source: 'new' };
}
