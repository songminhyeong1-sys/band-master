import { afterEach, describe, expect, it, vi } from 'vitest';
import { GENRES } from '../../content/genres';
import { createGmBackend, SETUP_HANDLE } from './gmBackend';
import type { Mixer } from './mixer';

/** 가짜 워크릿 노드: 받은 메시지를 모은다. init을 받으면 reply로 답한다 */
function installFakeNode(reply: 'ready' | 'error') {
  const sent: any[] = [];
  const nodes: any[] = [];
  class FakeNode {
    port: any = {
      onmessage: null as ((e: MessageEvent) => void) | null,
      postMessage: (m: any) => {
        sent.push(m);
        if (m.type === 'init') {
          queueMicrotask(() => this.port.onmessage?.({ data: reply === 'ready' ? { type: 'ready' } : { type: 'error', message: '읽기 실패' } } as MessageEvent));
        }
      },
    };
    connect = vi.fn();
    disconnect = vi.fn();
    constructor() {
      nodes.push(this);
    }
  }
  vi.stubGlobal('AudioWorkletNode', FakeNode);
  return { sent, nodes };
}

const fakeMixer = { input: vi.fn(() => ({})) } as unknown as Mixer;
const okFetch = () => vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) })));
const ctxWith = (worklet: unknown) => ({ audioWorklet: worklet }) as unknown as AudioContext;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createGmBackend', () => {
  it('설정 이벤트는 따로 둔 묶음 번호로 보내고, stopAll은 음 묶음만 취소한다', async () => {
    const { sent } = installFakeNode('ready');
    okFetch();
    const { backend, ready } = createGmBackend(ctxWith({ addModule: vi.fn(async () => {}) }), fakeMixer);
    await ready;
    sent.length = 0;
    backend.setGenre(GENRES.rock, 1);
    backend.stopAll();
    const ev = sent.find((m) => m.type === 'events');
    expect(ev.events.length).toBeGreaterThan(0);
    expect(ev.events.every((e: { handle: number }) => e.handle === SETUP_HANDLE)).toBe(true);
    const cancel = sent.find((m) => m.type === 'cancel');
    expect(cancel.handle).not.toBe(SETUP_HANDLE);
  });

  it('audioWorklet이 없으면 사운드폰트를 받기 전에 실패한다', async () => {
    installFakeNode('ready');
    okFetch();
    const { ready } = createGmBackend(ctxWith(undefined), fakeMixer);
    await expect(ready).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('워크릿이 error를 보내면 노드를 끊고 reject한다', async () => {
    const { nodes } = installFakeNode('error');
    okFetch();
    const { ready } = createGmBackend(ctxWith({ addModule: vi.fn(async () => {}) }), fakeMixer);
    await expect(ready).rejects.toThrow('읽기 실패');
    expect(nodes[0].disconnect).toHaveBeenCalled();
  });
});
