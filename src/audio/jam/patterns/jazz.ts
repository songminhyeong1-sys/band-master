/**
 * 재즈 패턴 표(8칸 = 8분음표). 스윙은 BGM 규칙이 적용한다.
 */
import type { GenrePatterns, LeadStyle } from './index';

const lead = (phraseEvery: number, phraseBars: number, cells: string[]): LeadStyle => ({
  register: [62, 84],
  cells,
  phraseEvery,
  phraseBars,
  maxStep: 2,
});

export const JAZZ_PATTERNS: GenrePatterns = {
  drums: {
    1: { steps: 8, lanes: { ride: 'x.x.x.x.' } },
    2: { steps: 8, lanes: { ride: 'x.xxx.xx' } },
    3: { steps: 8, lanes: { ride: 'x.xxx.xx', hat: '..x...x.' } },
    4: { steps: 8, lanes: { ride: 'x.xxx.xx', hat: '..x...x.', kick: 'o.......', snare: '.......o' } },
    5: { steps: 8, lanes: { ride: 'X.xxX.xx', hat: '..x...x.', kick: 'o...o...', snare: '...o...o' } },
  },
  drumFill: { steps: 8, lanes: { kick: 'o.......', snare: '..x.xxX.', tomHi: '....x...' } },
  drumBreak: { steps: 8, lanes: { ride: 'x.x.x.x.', hat: '..x...x.' } },
  bass: {
    1: { steps: 8, line: 'R-------', register: 40 },
    2: { steps: 8, line: 'R---5---', register: 40 },
    3: { steps: 8, line: 'R-R-5-5-', register: 40 },
    4: { steps: 8, line: 'R-3-5-A-', register: 40 },
    5: { steps: 8, line: 'R-5-6-A-', register: 40 },
  },
  rhythm: {
    1: { kind: 'comp', steps: 8, hits: 'X-------', voicing: 'shell', register: 52 },
    2: { kind: 'comp', steps: 8, hits: 'X---X---', voicing: 'shell', register: 52 },
    3: { kind: 'comp', steps: 8, hits: 'x-x-x-x-', voicing: 'shell', register: 52 },
    4: { kind: 'comp', steps: 8, hits: 'x-X-x-X-', voicing: 'shell', register: 52 },
    5: { kind: 'comp', steps: 8, hits: '.xX-.xX-', voicing: 'shell', register: 52 },
  },
  keys: {
    1: { kind: 'comp', steps: 8, hits: 'X-------', voicing: 'seventh', register: 60 },
    2: { kind: 'comp', steps: 8, hits: 'X..X----', voicing: 'seventh', register: 60 },
    3: { kind: 'comp', steps: 8, hits: '..X-..X-', voicing: 'seventh', register: 60 },
    4: { kind: 'arp', steps: 8, notes: '1.2.3.4.', register: 60 },
    5: { kind: 'comp', steps: 8, hits: 'X..X..X.', voicing: 'seventh', register: 60 },
  },
  lead: {
    1: lead(8, 1, ['x---x---', '..x---x-', 'x-x-----']),
    2: lead(4, 1, ['x-x-x---', '..x-x-x-', 'x---x-x-']),
    3: lead(4, 2, ['x-xxx---', 'x-x-x-x-', '..xxx-x-']),
    4: lead(4, 2, ['xxx-x-x-', 'x-xxx-xx', '.xx-xxx-']),
    5: lead(4, 2, ['xxxxx-x-', 'x-xxxxx-', 'xx-xxxx-']),
  },
};
