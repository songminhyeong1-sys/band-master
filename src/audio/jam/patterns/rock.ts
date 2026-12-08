/**
 * 락 패턴 표(16칸, 4/4).
 */
import type { GenrePatterns, LeadStyle } from './index';

const lead = (phraseEvery: number, phraseBars: number, cells: string[]): LeadStyle => ({
  register: [64, 84],
  cells,
  phraseEvery,
  phraseBars,
  maxStep: 2,
});

export const ROCK_PATTERNS: GenrePatterns = {
  drums: {
    1: { steps: 16, lanes: { kick: 'X.......X.......' } },
    2: { steps: 16, lanes: { kick: 'X.......X.......', snare: '....X.......X...' } },
    3: { steps: 16, lanes: { kick: 'X.......X.......', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' } },
    4: { steps: 16, lanes: { kick: 'X.....x.X.x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' } },
    5: { steps: 16, lanes: { kick: 'X.....x.X.x...x.', snare: '....X..o....X...', hat: 'xoxoxoxoxoxoxoxo' } },
  },
  drumFill: {
    steps: 16,
    lanes: { kick: 'X...............', snare: '....X.......xxXX', tomHi: '........X.x.....', tomLo: '..........x.....' },
  },
  drumBreak: { steps: 16, lanes: { kick: 'X.......X.......', hat: 'x...x...x...x...' } },
  bass: {
    1: { steps: 16, line: 'R-------R-------', register: 40 },
    2: { steps: 16, line: 'R---R---R---R---', register: 40 },
    3: { steps: 16, line: 'R.R.R.R.R.R.R.R.', register: 40 },
    4: { steps: 16, line: 'R.R.R.R.R.R.5.8.', register: 40 },
    5: { steps: 16, line: 'R.R.R.8.R.R.5.A.', register: 40 },
  },
  rhythm: {
    1: { kind: 'comp', steps: 16, hits: 'X---------------', voicing: 'power', register: 45 },
    2: { kind: 'comp', steps: 16, hits: 'X-------X-------', voicing: 'power', register: 45 },
    3: { kind: 'comp', steps: 16, hits: 'X---X---X---X---', voicing: 'power', register: 45 },
    4: { kind: 'comp', steps: 16, hits: 'X.x.X.x.X.x.X.x.', voicing: 'power', register: 45 },
    5: { kind: 'comp', steps: 16, hits: 'X.xxX.x.X.xxX.x.', voicing: 'power', register: 45 },
  },
  keys: {
    1: { kind: 'comp', steps: 16, hits: 'X---------------', voicing: 'triad', register: 60 },
    2: { kind: 'comp', steps: 16, hits: 'X-------X-------', voicing: 'triad', register: 60 },
    3: { kind: 'comp', steps: 16, hits: '....X---....X---', voicing: 'triad', register: 60 },
    // 4·5단계도 화음으로 친다: 오르간 아르페지오는 '유령의 집' 소리가 나서 뺐다(결정 57)
    4: { kind: 'comp', steps: 16, hits: 'X-----X---X-X---', voicing: 'triad', register: 60 },
    5: { kind: 'comp', steps: 16, hits: 'X-----X-x-X-X-x-', voicing: 'seventh', register: 60 },
  },
  lead: {
    1: lead(8, 1, ['x---x---', '..x---x-', 'x-x-----']),
    2: lead(4, 1, ['x-x-x---', '..x-x-x-', 'x---x-x-']),
    3: lead(4, 2, ['x-xxx---', 'x-x-x-x-', '..xxx-x-']),
    4: lead(4, 2, ['xxx-x-x-', 'x-xxx-xx', '.xx-xxx-']),
    5: lead(4, 2, ['xxxxx-x-', 'x-xxxxx-', 'xx-xxxx-']),
  },
};
