import { describe, expect, it } from 'vitest';
import { D } from '../core/num';
import { initialState } from '../core/state';
import { memoryStorage } from '../test/memoryStorage';
import { SAVE_VERSION } from './serialize';
import { BACKUP_KEY, BROKEN_KEY, SAVE_KEY, loadGame, openStorage, saveGame } from './storage';

describe('saveGame / loadGame', () => {
  it('저장이 없으면 새 게임', () => {
    const r = loadGame(memoryStorage());
    expect(r.source).toBe('new');
    expect(r.savedAt).toBeNull();
  });
  it('저장한 것을 불러온다', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), notes: D(42) }, 1000);
    const r = loadGame(st);
    expect(r.source).toBe('main');
    expect(r.state.notes.toNumber()).toBe(42);
    expect(r.savedAt).toBe(1000);
  });
  it('두 번째 저장 때 첫 저장이 백업으로 간다', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), notes: D(1) }, 1000);
    const first = st.getItem(SAVE_KEY);
    saveGame(st, { ...initialState(), notes: D(2) }, 2000);
    expect(st.getItem(BACKUP_KEY)).toBe(first);
  });
  it('현재 저장이 깨졌으면 백업을 불러온다', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), notes: D(1) }, 1000);
    saveGame(st, { ...initialState(), notes: D(2) }, 2000);
    st.setItem(SAVE_KEY, '{깨짐');
    const r = loadGame(st);
    expect(r.source).toBe('backup');
    expect(r.state.notes.toNumber()).toBe(1);
  });
  it('깨진 현재 저장은 백업을 덮어쓰지 않는다', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), notes: D(1) }, 1000);
    saveGame(st, { ...initialState(), notes: D(2) }, 2000);
    const backup = st.getItem(BACKUP_KEY);
    st.setItem(SAVE_KEY, '{깨짐');
    saveGame(st, { ...initialState(), notes: D(3) }, 3000);
    expect(st.getItem(BACKUP_KEY)).toBe(backup);
  });
  it('깨진 상태(NaN)는 저장하지 않는다', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), notes: D(NaN) }, 1000);
    expect(st.getItem(SAVE_KEY)).toBeNull();
  });
  it('더 새 버전 저장은 newer로 알린다(깨진 저장으로 보지 않는다)', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), notes: D(1) }, 1000);
    saveGame(st, { ...initialState(), notes: D(2) }, 2000);
    st.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 0, state: {} }));
    const r = loadGame(st);
    expect(r.source).toBe('newer');
    expect(r.savedAt).toBeNull();
    expect(r.state.notes.eq(0)).toBe(true);
  });
  it('저장소를 읽다 예외가 나면 unavailable', () => {
    const st = memoryStorage();
    st.getItem = () => {
      throw new Error('SecurityError');
    };
    const r = loadGame(st);
    expect(r.source).toBe('unavailable');
    expect(r.savedAt).toBeNull();
  });
  it('저장소에 쓰다 예외가 나도 saveGame은 던지지 않고 failed', () => {
    const st = memoryStorage();
    st.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(saveGame(st, initialState(), 1000)).toBe('failed');
  });
  it('saveGame은 쓰면 ok', () => {
    expect(saveGame(memoryStorage(), initialState(), 1000)).toBe('ok');
  });
  it('읽을 수 없는 현재 저장은 덮어쓰기 전에 BROKEN_KEY로 보존한다', () => {
    const st = memoryStorage();
    st.setItem(SAVE_KEY, '{깨짐');
    saveGame(st, { ...initialState(), notes: D(3) }, 3000);
    expect(st.getItem(BROKEN_KEY)).toBe('{깨짐');
    expect(loadGame(st).source).toBe('main');
  });
  it('현재 저장이 더 새 버전이면 saveGame은 newer를 돌려주고 아무것도 쓰지 않는다', () => {
    const st = memoryStorage();
    const newer = JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 0, state: {} });
    st.setItem(SAVE_KEY, newer);
    expect(saveGame(st, initialState(), 1000)).toBe('newer');
    expect(st.getItem(SAVE_KEY)).toBe(newer);
    expect(st.getItem(BACKUP_KEY)).toBeNull();
    expect(st.getItem(BROKEN_KEY)).toBeNull();
  });
  it('현재 저장이 깨졌고 백업이 더 새 버전이면 newer', () => {
    const st = memoryStorage();
    st.setItem(SAVE_KEY, '{깨짐');
    st.setItem(BACKUP_KEY, JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 0, state: {} }));
    expect(loadGame(st).source).toBe('newer');
  });
});

describe('openStorage', () => {
  it('저장소 접근이 던지면 모든 메서드가 던지는 저장소를 주고 loadGame은 unavailable', () => {
    const st = openStorage(() => {
      throw new Error('SecurityError');
    });
    expect(() => st.getItem('x')).toThrow();
    expect(loadGame(st).source).toBe('unavailable');
    expect(saveGame(st, initialState(), 1)).toBe('failed');
  });
  it('정상이면 그대로 돌려준다', () => {
    const m = memoryStorage();
    expect(openStorage(() => m)).toBe(m);
  });
});
