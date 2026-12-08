/**
 * 소리 설정(볼륨·음소거) 저장·읽기. 저장소 오류는 조용히 넘긴다.
 */
export const AUDIO_KEY = 'band-master-audio';
export interface AudioSettings { volume: number; muted: boolean }
export const DEFAULT_AUDIO: AudioSettings = { volume: 0.6, muted: false };

/** 깨졌거나 없거나 저장소 오류면 기본값, volume은 0~1로 자른다 */
export function loadAudioSettings(storage: Storage): AudioSettings {
  try {
    const raw = storage.getItem(AUDIO_KEY);
    if (raw === null) return { ...DEFAULT_AUDIO };
    const o: unknown = JSON.parse(raw);
    if (typeof o !== 'object' || o === null) return { ...DEFAULT_AUDIO };
    const r = o as Record<string, unknown>;
    const v = typeof r.volume === 'number' && Number.isFinite(r.volume) ? Math.min(1, Math.max(0, r.volume)) : DEFAULT_AUDIO.volume;
    return { volume: v, muted: r.muted === true };
  } catch {
    return { ...DEFAULT_AUDIO };
  }
}

export function saveAudioSettings(storage: Storage, s: AudioSettings): void {
  try {
    storage.setItem(AUDIO_KEY, JSON.stringify(s));
  } catch {
    // 저장 실패는 무시한다
  }
}
