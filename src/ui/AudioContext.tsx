/** React에서 AudioController를 읽는 통로. 값이 null이면(테스트 등) 소리 화면은 숨고 패드는 소리 없이 동작한다 */
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { AudioController, AudioSnapshot } from '../audio/controller';

/** 화면이 쓰는 부분만(테스트에서 가짜를 넣기 쉽게) */
export type AudioApi = Pick<AudioController, 'unlock' | 'setVolume' | 'setMuted' | 'setDevGenre' | 'subscribe' | 'getSnapshot'>;

const AudioCtx = createContext<AudioApi | null>(null);

export function AudioProvider({ value, children }: { value: AudioApi | null; children: ReactNode }) {
  return <AudioCtx.Provider value={value}>{children}</AudioCtx.Provider>;
}

export function useAudio(): AudioApi | null {
  return useContext(AudioCtx);
}

const NO_SUBSCRIBE = () => () => {};
const NO_SNAPSHOT = (): AudioSnapshot | null => null;

/** 소리 설정·백엔드 종류가 바뀌면 다시 그린다. audio가 없으면 null */
export function useAudioState(): { audio: AudioApi; state: AudioSnapshot } | null {
  const audio = useAudio();
  const state = useSyncExternalStore(audio ? audio.subscribe : NO_SUBSCRIBE, audio ? audio.getSnapshot : NO_SNAPSHOT);
  return audio && state ? { audio, state } : null;
}
