/**
 * SF2 백엔드(메인 스레드): 사운드폰트 받기 → 워크릿(gmWorklet.ts) 만들기 → 예약.
 * - ready는 받기 실패·워크릿 없음·읽기 실패일 때만 reject(호출자는 신스로 계속한다). 오래 걸려도 기다린다(늦게 되면 그때 GM으로 바뀐다)
 * - 워크릿의 출력 i는 mixer.input(GM_PARTS[i])로 잇는다
 * - 예약은 절대 오디오 시각이라 박자 격자와 신스 백엔드와 같은 기준이다
 * jsdom에서는 AudioWorklet이 없어 돌릴 수 없으므로 얇게 둔다(순수 로직은 gmMap·gmQueue가 테스트).
 */
import workletUrl from './gmWorklet.ts?worker&url';
import type { Backend } from './backend';
import type { GenreDef } from '../../content/genres';
import { GM_BANK_PATH, GM_PARTS, genreSetupEvents, toGmEvents } from './gmMap';
import type { Mixer } from './mixer';
import type { ScheduledNote } from './scheduler';

/** 음 이벤트 묶음 번호(stopAll 때 이 묶음만 지운다) */
const HANDLE = 1;
/** 설정 이벤트(프로그램·CC) 묶음 번호. stopAll로 지우지 않는다(지우면 악기 설정을 잃어 다음 마디가 피아노로 울린다) */
export const SETUP_HANDLE = 0;

type WorkletReply = { type: 'ready' } | { type: 'error'; message: string };

export function createGmBackend(ctx: AudioContext, mixer: Mixer): { backend: Backend; ready: Promise<void> } {
  let node: AudioWorkletNode | null = null;
  let nextNote = 0;
  // 준비 전에 온 요청은 버린다(컨트롤러는 ready 뒤에야 이 백엔드로 바꾼다)
  const post = (msg: unknown): void => node?.port.postMessage(msg);

  const load = async (): Promise<void> => {
    // 워크릿이 없는 브라우저면 사운드폰트(수 MB)를 받기 전에 바로 실패
    if (!ctx.audioWorklet) throw new Error('이 브라우저는 AudioWorklet을 지원하지 않습니다');
    const res = await fetch(`${import.meta.env.BASE_URL}${GM_BANK_PATH}`);
    if (!res.ok) throw new Error(`사운드폰트를 받지 못했습니다 (${res.status})`);
    const bank = await res.arrayBuffer();
    await ctx.audioWorklet.addModule(workletUrl);
    const n = new AudioWorkletNode(ctx, 'bm-gm', {
      numberOfInputs: 0,
      numberOfOutputs: GM_PARTS.length,
      outputChannelCount: GM_PARTS.map(() => 2),
      processorOptions: { outputs: GM_PARTS.length },
    });
    try {
      GM_PARTS.forEach((part, i) => n.connect(mixer.input(part), i));
      await new Promise<void>((resolve, reject) => {
        n.port.onmessage = (e: MessageEvent<WorkletReply>) => {
          if (e.data.type === 'ready') resolve();
          else if (e.data.type === 'error') reject(new Error(e.data.message));
        };
        n.port.postMessage({ type: 'init', bank }, [bank]);
      });
    } catch (err) {
      // 실패하면 반쯤 만든 노드를 끊는다
      n.port.onmessage = null;
      try {
        n.disconnect();
      } catch {
        // 이미 끊김
      }
      throw err;
    }
    n.port.onmessage = null;
    node = n;
  };

  const ready = load();

  const backend: Backend = {
    kind: 'gm',
    setGenre(genre: GenreDef, ctxTime: number) {
      post({ type: 'events', events: genreSetupEvents(SETUP_HANDLE, genre, ctxTime) });
    },
    play(notes: readonly ScheduledNote[]) {
      post({ type: 'events', events: toGmEvents(HANDLE, notes, () => ++nextNote) });
    },
    stopAll() {
      post({ type: 'cancel', handle: HANDLE });
    },
  };
  return { backend, ready };
}
