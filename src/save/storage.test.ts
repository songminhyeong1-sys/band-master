import { describe, expect, it } from 'vitest';
import { D } from '../core/num';
import { initialState } from '../core/state';
import { memoryStorage } from '../test/memoryStorage';
import { BACKUP_KEY, SAVE_KEY, loadGame, saveGame } from './storage';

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
});
