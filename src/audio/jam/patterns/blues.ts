/**
 * 블루스 패턴 표(8칸 = 8분음표). 스윙은 BGM 규칙(Task 6)이 적용한다.
 */
import type { GenrePatterns, LeadStyle } from './index';

const lead = (phraseEvery: number, phraseBars: number, cells: string[]): LeadStyle => ({
  register: [62, 84],
  cells,
  phraseEvery,
  phraseBars,
  maxStep: 2,
});

export const BLUES_PATTERNS: GenrePatterns = {
  drums: {
    1: { steps: 8, lanes: { kick: 'X...X...' } },
    2: { steps: 8, lanes: { kick: 'X...X...', snare: '..X...X.' } },
    3: { steps: 8, lanes: { kick: 'X...X...', snare: '..X...X.', hat: 'xxxxxxxx' } },
    4: { steps: 8, lanes: { kick: 'X...X..x', snare: '..X...Xo', hat: 'xxxxxxxx' } },
    5: { steps: 8, lanes: { kick: 'X...X..x', snare: '.oX..oX.', hat: 'Xxxxxxxx' } },
  },
  drumFill: { steps: 8, lanes: { kick: 'X.......', snare: '..X.xxXX', tomHi: '....x...' } },
  drumBreak: { steps: 8, lanes: { kick: 'X.......', hat: 'x.x.x.x.' } },
  bass: {
    1: { steps: 8, line: 'R-------', register: 40 },
    2: { steps: 8, line: 'R-R-R-R-', register: 40 },
    3: { steps: 8, line: 'R-R-5-5-', register: 40 },
    4: { steps: 8, line: 'R-3-5-6-', register: 40 },
    5: { steps: 8, line: 'R3567653', register: 40 },
  },
  rhythm: {
    1: { kind: 'comp', steps: 8, hits: 'X-------', voicing: 'shell', register: 52 },
    2: { kind: 'comp', steps: 8, hits: 'X---X---', voicing: 'shell', register: 52 },
    3: { kind: 'comp', steps: 8, hits: '..X-..X-', voicing: 'shell', register: 52 },
    4: { kind: 'comp', steps: 8, hits: 'X-x-X-x-', voicing: 'seventh', register: 52 },
    5: { kind: 'comp', steps: 8, hits: 'X.xxX.xx', voicing: 'seventh', register: 52 },
  },
  keys: {
    1: { kind: 'comp', steps: 8, hits: 'X-------', voicing: 'seventh', register: 60 },
    2: { kind: 'comp', steps: 8, hits: '..X-..X-', voicing: 'seventh', register: 60 },
    3: { kind: 'comp', steps: 8, hits: 'x.X-x.X-', voicing: 'seventh', register: 60 },
    4: { kind: 'arp', steps: 8, notes: '1234321.', register: 60 },
    5: { kind: 'arp', steps: 8, notes: '1.3.4.3.', register: 60 },
  },
  lead: {
    1: lead(8, 1, ['x---x---', '..x---x-', 'x-x-----']),
    2: lead(4, 1, ['x-x-x---', '..x-x-x-', 'x---x-x-']),
    3: lead(4, 2, ['x-xxx---', 'x-x-x-x-', '..xxx-x-']),
    4: lead(4, 2, ['xxx-x-x-', 'x-xxx-xx', '.xx-xxx-']),
    5: lead(4, 2, ['xxxxx-x-', 'x-xxxxx-', 'xx-xxxx-']),
  },
};
