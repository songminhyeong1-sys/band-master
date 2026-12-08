/**
 * 펑크 패턴 표(16칸, 4/4).
 */
import type { GenrePatterns, LeadStyle } from './index';

const lead = (phraseEvery: number, phraseBars: number, cells: string[]): LeadStyle => ({
  register: [64, 86],
  cells,
  phraseEvery,
  phraseBars,
  maxStep: 2,
});

export const FUNK_PATTERNS: GenrePatterns = {
  drums: {
    1: { steps: 16, lanes: { kick: 'X.........X.....' } },
    2: { steps: 16, lanes: { kick: 'X.........X.....', snare: '....X.......X...' } },
    3: { steps: 16, lanes: { kick: 'X.........X.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' } },
    4: { steps: 16, lanes: { kick: 'X..x......X..x..', snare: '....X..o.o..X...', hat: 'xxxxxxxxxxxxxxxx' } },
    5: { steps: 16, lanes: { kick: 'X..x..X...X..x..', snare: '....X..o.o..X..o', hat: 'xoxoxoxoXoxoxoxo' } },
  },
  drumFill: { steps: 16, lanes: { kick: 'X.........X.....', snare: '....X...xxXxXXXX' } },
  drumBreak: { steps: 16, lanes: { kick: 'X.........X.....', hat: 'x.x.x.x.x.x.x.x.' } },
  bass: {
    1: { steps: 16, line: 'R---------------', register: 40 },
    2: { steps: 16, line: 'R-------R-------', register: 40 },
    3: { steps: 16, line: 'R..R..R.R..R..R.', register: 40 },
    4: { steps: 16, line: 'R..R..8.R.R.7...', register: 40 },
    5: { steps: 16, line: 'R.8R..7.R.5.8.R.', register: 40 },
  },
  rhythm: {
    1: { kind: 'comp', steps: 16, hits: '....X.......X...', voicing: 'upper', register: 60 },
    2: { kind: 'comp', steps: 16, hits: '....X..x....X..x', voicing: 'upper', register: 60 },
    3: { kind: 'comp', steps: 16, hits: 'x.x.X.x.x.x.X.x.', voicing: 'upper', register: 60 },
    4: { kind: 'comp', steps: 16, hits: 'x.xxX.x.x.xxX.x.', voicing: 'upper', register: 60 },
    5: { kind: 'comp', steps: 16, hits: 'x.xxX.xxx.xxX.x.', voicing: 'upper', register: 60 },
  },
  keys: {
    1: { kind: 'comp', steps: 16, hits: 'X---------------', voicing: 'seventh', register: 60 },
    2: { kind: 'comp', steps: 16, hits: 'X-------....X---', voicing: 'seventh', register: 60 },
    3: { kind: 'comp', steps: 16, hits: '..X-....X-..X-..', voicing: 'seventh', register: 60 },
    4: { kind: 'arp', steps: 16, notes: '1.3.2.4.1.3.2.4.', register: 60 },
    5: { kind: 'arp', steps: 16, notes: '1.2.3.4.5.4.3.2.', register: 60 },
  },
  lead: {
    1: lead(8, 1, ['x---x---', '..x---x-', 'x-x-----']),
    2: lead(4, 1, ['x-x-x---', '..x-x-x-', 'x---x-x-']),
    3: lead(4, 2, ['x-xxx---', 'x-x-x-x-', '..xxx-x-']),
    4: lead(4, 2, ['xxx-x-x-', 'x-xxx-xx', '.xx-xxx-']),
    5: lead(4, 2, ['xxxxx-x-', 'x-xxxxx-', 'xx-xxxx-']),
  },
};
