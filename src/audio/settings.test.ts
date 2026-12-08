import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../test/memoryStorage';
import { AUDIO_KEY, DEFAULT_AUDIO, loadAudioSettings, saveAudioSettings } from './settings';

describe('소리 설정', () => {
  it('없으면 기본값', () => {
    expect(loadAudioSettings(memoryStorage())).toEqual(DEFAULT_AUDIO);
  });
  it('저장한 것을 읽는다', () => {
    const st = memoryStorage();
    saveAudioSettings(st, { volume: 0.3, muted: true });
    expect(loadAudioSettings(st)).toEqual({ volume: 0.3, muted: true });
  });
  it('깨진 값은 기본값, 볼륨은 0~1로', () => {
    const st = memoryStorage();
    st.setItem(AUDIO_KEY, '{깨짐');
    expect(loadAudioSettings(st)).toEqual(DEFAULT_AUDIO);
    st.setItem(AUDIO_KEY, JSON.stringify({ volume: 7, muted: 'x' }));
    expect(loadAudioSettings(st)).toEqual({ volume: 1, muted: false });
  });
  it('저장소 오류는 조용히', () => {
    const bad = { ...memoryStorage(), getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } } as Storage;
    expect(loadAudioSettings(bad)).toEqual(DEFAULT_AUDIO);
    expect(() => saveAudioSettings(bad, DEFAULT_AUDIO)).not.toThrow();
  });
});
