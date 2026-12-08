/**
 * 메탈 패턴 표(16칸, 4/4).
 */
import type { GenrePatterns, LeadStyle } from './index';

const lead = (phraseEvery: number, phraseBars: number, cells: string[]): LeadStyle => ({
  register: [64, 88],
  cells,
  phraseEvery,
  phraseBars,
  maxStep: 2,
});

export const METAL_PATTERNS: GenrePatterns = {
  drums: {
    1: { steps: 16, lanes: { kick: 'X.......X.......' } },
    2: { steps: 16, lanes: { kick: 'X.......X.......', snare: '....X.......X...' } },
    3: { steps: 16, lanes: { kick: 'X.......X.......', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' } },
    4: { steps: 16, lanes: { kick: 'X.X...X.X.X...X.', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' } },
    5: { steps: 16, lanes: { kick: 'XxXxXxXxXxXxXxXx', snare: '....X.......X...', ride: 'x.x.x.x.x.x.x.x.' } },
  },
  drumFill: { steps: 16, lanes: { kick: 'X...X...........', snare: '........xxxxXXXX', tomHi: '..X...X.........' } },
  drumBreak: { steps: 16, lanes: { kick: 'X.......X.......', ride: 'x...x...x...x...' } },
  bass: {
    1: { steps: 16, line: 'R-------R-------', register: 28 },
    2: { steps: 16, line: 'R---R---R---R---', register: 28 },
    3: { steps: 16, line: 'R.R.R.R.R.R.R.R.', register: 28 },
    4: { steps: 16, line: 'RRR.RRR.RRR.R.R.', register: 28 },
    5: { steps: 16, line: 'RRRRRRRRRRRR8.5.', register: 28 },
  },
  rhythm: {
    1: { kind: 'comp', steps: 16, hits: 'X---------------', voicing: 'power', register: 40 },
    2: { kind: 'comp', steps: 16, hits: 'X-------X-------', voicing: 'power', register: 40 },
    3: { kind: 'comp', steps: 16, hits: 'X.x.X.x.X.x.X.x.', voicing: 'power', register: 40 },
    4: { kind: 'comp', steps: 16, hits: 'X.xxX.xxX.xxX.xx', voicing: 'power', register: 40 },
    5: { kind: 'comp', steps: 16, hits: 'XxxxXxxxXxx.X.x.', voicing: 'power', register: 40 },
  },
  keys: {
    1: { kind: 'comp', steps: 16, hits: 'X---------------', voicing: 'triad', register: 60 },
    2: { kind: 'comp', steps: 16, hits: 'X---------------', voicing: 'triad', register: 60 },
    3: { kind: 'comp', steps: 16, hits: 'X---------------', voicing: 'triad', register: 60 },
    4: { kind: 'comp', steps: 16, hits: 'X-------X-------', voicing: 'triad', register: 60 },
    5: { kind: 'comp', steps: 16, hits: 'X-------X-------', voicing: 'triad', register: 60 },
  },
  lead: {
    1: lead(8, 1, ['x---x---', '..x---x-', 'x-x-----']),
    2: lead(4, 1, ['x-x-x---', '..x-x-x-', 'x---x-x-']),
    3: lead(4, 2, ['x-xxx---', 'x-x-x-x-', '..xxx-x-']),
    4: lead(4, 2, ['xxx-x-x-', 'x-xxx-xx', '.xx-xxx-']),
    5: lead(4, 2, ['xxxxx-x-', 'x-xxxxx-', 'xx-xxxx-']),
  },
};
