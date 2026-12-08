import { describe, expect, it } from 'vitest';
import { runCheckin } from './checkin';

const DAY = 86400;

describe('밸런스: 틈틈이 확인형(하루 5번 × 10분 + 오프라인)', () => {
  it('첫 곡 70~100분 · 첫 앨범 3~4일 · 엔딩(앨범 5) 7~14일', () => {
    const t0 = performance.now();
    const r = runCheckin({ days: 16, seed: 1 });
    const ms = performance.now() - t0;
    const rows = [
      `첫 곡: ${r.firstSongSec === null ? '없음' : `${(r.firstSongSec / 60).toFixed(1)}분`}`,
      ...r.albumSec.map((sec, i) => `앨범 ${i + 1}: ${(sec / DAY).toFixed(2)}일`),
      `엔딩: ${r.endingSec === null ? '16일 안에 못 함' : `${(r.endingSec / DAY).toFixed(2)}일`}`,
      `실행 시간: ${(ms / 1000).toFixed(1)}초`,
    ];
    console.log(`[sim:week] seed 1\n${rows.join('\n')}`);
    expect(r.firstSongSec).not.toBeNull();
    expect(r.firstSongSec!).toBeGreaterThanOrEqual(70 * 60);
    expect(r.firstSongSec!).toBeLessThanOrEqual(100 * 60);
    expect(r.albumSec.length).toBeGreaterThanOrEqual(1);
    expect(r.albumSec[0]).toBeGreaterThanOrEqual(3 * DAY);
    expect(r.albumSec[0]).toBeLessThanOrEqual(4 * DAY);
    expect(r.endingSec).not.toBeNull();
    expect(r.endingSec!).toBeGreaterThanOrEqual(7 * DAY);
    expect(r.endingSec!).toBeLessThanOrEqual(14 * DAY);
    expect(ms).toBeLessThan(60_000);
  }, 120_000);
});
