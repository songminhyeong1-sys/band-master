import { describe, expect, it } from 'vitest';
import { FIRST_SONG_GOAL } from '../content/songs';
import { D, formatNum } from '../core/num';
import { simulate } from './bot';

const OPTS = { onBeatRate: 0.7, seed: 1 };

describe('밸런스: 첫 곡', () => {
  it('90분 계속 플레이해서 번 음표(FIRST_SONG_GOAL 조정 기준)', () => {
    const r = simulate({ ...OPTS, maxSec: 90 * 60, stopAtSong: false });
    console.log(`[sim] 90분 동안 번 음표: ${formatNum(r.state.songEarned)} (지금 FIRST_SONG_GOAL ${formatNum(D(FIRST_SONG_GOAL))})`);
    expect(r.state.songEarned.gt(0)).toBe(true);
  }, 60_000);

  it('첫 곡 완성: 계속 플레이하면 60~120분', () => {
    const r = simulate({ ...OPTS, maxSec: 6 * 3600, stopAtSong: true });
    console.log(`[sim] 첫 곡 완성: ${r.firstSongSec === null ? '6시간 안에 못 함' : `${(r.firstSongSec / 60).toFixed(1)}분`}`);
    expect(r.firstSongSec).not.toBeNull();
    expect(r.firstSongSec!).toBeGreaterThanOrEqual(60 * 60);
    expect(r.firstSongSec!).toBeLessThanOrEqual(120 * 60);
  }, 60_000);
});
