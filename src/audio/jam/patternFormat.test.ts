import { describe, expect, it } from 'vitest';
import { GENRE_IDS } from '../../content/genres';
import { parseNumeral } from '../../music/chord';
import { PATTERNS } from './patterns';
import { arpEvents, bassEvents, compEvents, drumEvents, voice } from './patternFormat';
import { levelOf } from './types';

const E = parseNumeral('I', 4); // E
const A7 = parseNumeral('IV7', 4); // A7
const at = (c = E) => () => c;

describe('levelOf', () => {
  it.each([[0, 0], [1, 1], [9, 1], [10, 2], [25, 3], [50, 4], [99, 4], [100, 5], [500, 5]])('%s대 → %s', (n, l) => {
    expect(levelOf(n)).toBe(l);
  });
});

describe('drumEvents', () => {
  it('16칸 킥·스네어', () => {
    const ev = drumEvents({ steps: 16, lanes: { kick: 'X.......x.......', snare: '....X.......o...' } }, 4);
    expect(ev.map((e) => [e.midi, e.beat, e.vel])).toEqual([
      [36, 0, 0.9],
      [36, 2, 0.7],
      [38, 1, 0.9],
      [38, 3, 0.4],
    ]);
    expect(ev.every((e) => e.drum && e.part === 'drums' && e.dur === 0.25)).toBe(true);
  });
  it('길이가 다르면 Error', () => {
    expect(() => drumEvents({ steps: 16, lanes: { kick: 'X...' } }, 4)).toThrow();
  });
});

describe('bassEvents', () => {
  it('근음 늘이기와 접근음', () => {
    const ev = bassEvents({ steps: 8, line: 'R-5-8-.A', register: 40 }, at(), 9, 4);
    expect(ev.map((e) => [e.midi, e.beat, e.dur])).toEqual([
      [40, 0, 1],
      [47, 1, 1],
      [52, 2, 1],
      [44, 3.5, 0.5], // A(9)의 register 40에 가장 가까운 음 45(33은 7 차이) - 1
    ]);
  });
  it('7은 코드의 7음', () => {
    const ev = bassEvents({ steps: 4, line: 'R357', register: 45 }, at(A7), 9, 4);
    expect(ev.map((e) => e.midi)).toEqual([45, 49, 52, 55]);
  });
});

describe('voice', () => {
  it('power / triad / seventh / shell', () => {
    expect(voice(E, 'power', 40)).toEqual([40, 47, 52]);
    expect(voice(E, 'triad', 52)).toEqual([52, 56, 59]);
    expect(voice(A7, 'seventh', 57)).toEqual([57, 61, 64, 67]);
    expect(voice(A7, 'shell', 57)).toEqual([57, 61, 67]);
    expect(voice(E, 'seventh', 52)).toEqual([52, 56, 59, 64]);
  });
});

describe('upper 보이싱', () => {
  it('I9(E, 60) → 3음·7음·9음', () => {
    expect(voice(parseNumeral('I9', 4), 'upper', 60)).toEqual([68, 74, 78]);
  });
  it('i7(E, 60) → 9음이 없으면 옥타브', () => {
    expect(voice(parseNumeral('i7', 4), 'upper', 60)).toEqual([67, 74, 76]);
  });
  it('7음이 없으면 tones[2], 파워코드도 NaN 없이', () => {
    expect(voice(E, 'upper', 60)).toEqual([68, 71, 76]);
    const v = voice(parseNumeral('I5', 4), 'upper', 60);
    expect(v.every(Number.isFinite)).toBe(true);
    expect(v).toEqual([71, 76]);
  });
});

describe('compEvents / arpEvents', () => {
  it('코드를 한꺼번에', () => {
    const ev = compEvents({ kind: 'comp', steps: 4, hits: 'X-x.', voicing: 'triad', register: 52 }, 'rhythm', at(), 4);
    expect(ev.filter((e) => e.beat === 0).map((e) => e.midi)).toEqual([52, 56, 59]);
    expect(ev.filter((e) => e.beat === 0).every((e) => e.dur === 2 && e.vel === 0.75)).toBe(true);
    expect(ev.filter((e) => e.beat === 2).every((e) => e.vel === 0.5)).toBe(true);
    expect(ev.some((e) => e.beat === 3)).toBe(false);
  });
  it('아르페지오, 넘치면 옥타브 위', () => {
    const ev = arpEvents({ kind: 'arp', steps: 4, notes: '1245', register: 52 }, 'keys', at(), 4);
    expect(ev.map((e) => e.midi)).toEqual([52, 56, 64, 76]);
  });
  it('마디 안에서 코드가 바뀌면 그 자리 코드', () => {
    const chordAt = (b: number) => (b < 2 ? E : A7);
    const ev = compEvents({ kind: 'comp', steps: 2, hits: 'XX', voicing: 'power', register: 40 }, 'rhythm', chordAt, 4);
    expect(ev.filter((e) => e.beat === 2).map((e) => e.midi)[0]).toBe(45); // A: 40에 가장 가까운 A는 45
  });
});

describe('마디 중간 코드 바뀜', () => {
  const E7 = parseNumeral('I7', 4);
  const Cs7 = parseNumeral('VI7', 4); // C#7
  const turn = (b: number) => (b < 2 ? E7 : Cs7);
  it('베이스 늘이기는 코드가 바뀌는 칸에서 끊고 새 코드로 다시 친다', () => {
    const ev = bassEvents({ steps: 8, line: 'R-------', register: 40 }, turn, 9, 4);
    expect(ev.map((e) => [e.beat, e.dur, e.midi])).toEqual([[0, 2, 40], [2, 2, 37]]);
    expect(ev[1].vel).toBe(ev[0].vel);
  });
  it('컴핑 늘이기도 새 보이싱으로 다시 친다', () => {
    const ev = compEvents({ kind: 'comp', steps: 8, hits: 'X-------', voicing: 'triad', register: 52 }, 'rhythm', turn, 4);
    const first = ev.filter((e) => e.beat === 0);
    const second = ev.filter((e) => e.beat === 2);
    expect(first.length).toBe(3);
    expect(second.length).toBe(3);
    expect([...first, ...second].every((e) => e.dur === 2 && e.vel === 0.75)).toBe(true);
    expect(second.map((e) => e.midi)).toEqual(voice(Cs7, 'triad', 52));
  });
  it('아르페지오 늘이기도 같은 숫자를 새 보이싱에서', () => {
    const ev = arpEvents({ kind: 'arp', steps: 8, notes: '2-------', register: 52 }, 'keys', turn, 4);
    expect(ev.map((e) => [e.beat, e.dur, e.midi])).toEqual([
      [0, 2, voice(E7, 'seventh', 52)[1]],
      [2, 2, voice(Cs7, 'seventh', 52)[1]],
    ]);
  });
});

describe('베이스 5는 코드의 5음', () => {
  it('감7화음(#iv°7)이면 b5', () => {
    const d = parseNumeral('#iv°7', 4);
    const ev = bassEvents({ steps: 1, line: '5', register: 40 }, () => d, 4, 4);
    const r = bassEvents({ steps: 1, line: 'R', register: 40 }, () => d, 4, 4)[0].midi;
    expect(ev[0].midi - r).toBe(6);
  });
  it('장화음이면 완전5도', () => {
    const r = bassEvents({ steps: 1, line: 'R', register: 40 }, at(), 4, 4)[0].midi;
    expect(bassEvents({ steps: 1, line: '5', register: 40 }, at(), 4, 4)[0].midi - r).toBe(7);
  });
});

describe('셸 보이싱 예외', () => {
  it('파워코드는 NaN 없이', () => {
    const v = voice(parseNumeral('I5', 4), 'shell', 40);
    expect(v.every(Number.isFinite)).toBe(true);
    expect(v).toEqual([40, 47]);
  });
  it('6코드는 7음이 없으니 5음', () => {
    expect(voice(parseNumeral('I6', 4), 'shell', 40)).toEqual([40, 44, 47]);
  });
  it('dim7은 b5', () => {
    // key 4(E)의 #iv = 음이름 10(A#). nearestMidi(10, 40)=34(34·46이 같은 거리면 낮은 쪽). 톤 [0,3,6,9]: 7음(10·11) 없음 → t[2]=6 → [34, 37, 40]
    expect(voice(parseNumeral('#iv°7', 4), 'shell', 40)).toEqual([34, 37, 40]);
  });
});

describe('모르는 문자는 Error', () => {
  it('드럼·베이스·컴핑·아르페지오', () => {
    expect(() => drumEvents({ steps: 4, lanes: { kick: 'X?..' } }, 4)).toThrow();
    expect(() => bassEvents({ steps: 4, line: 'R?..', register: 40 }, at(), 4, 4)).toThrow();
    expect(() => compEvents({ kind: 'comp', steps: 4, hits: 'X?..', voicing: 'triad', register: 52 }, 'rhythm', at(), 4)).toThrow();
    expect(() => arpEvents({ kind: 'arp', steps: 4, notes: '1?..', register: 52 }, 'keys', at(), 4)).toThrow();
  });
});

describe('모든 패턴 표 × 여러 코드', () => {
  const chords = ['I', 'I7', 'ii7', '#iv°7', 'I5'].map((n) => parseNumeral(n, 4));
  const LEVELS = [1, 2, 3, 4, 5] as const;
  const check = (ev: ReturnType<typeof bassEvents>, meter: number) => {
    for (const e of ev) {
      expect(Number.isInteger(e.midi) && e.midi >= 0 && e.midi <= 127).toBe(true);
      expect(e.beat).toBeGreaterThanOrEqual(0);
      expect(e.beat + e.dur).toBeLessThanOrEqual(meter + 1e-9);
    }
  };
  it('midi·beat·dur가 정상 범위', () => {
    for (const g of GENRE_IDS) {
      const P = PATTERNS[g];
      for (const c of chords) {
        for (const meter of [4]) {
          for (const l of LEVELS) {
            check(drumEvents(P.drums[l], meter), meter);
            check(bassEvents(P.bass[l], () => c, c.root, meter), meter);
            check(compEvents(P.rhythm[l], 'rhythm', () => c, meter), meter);
            const k = P.keys[l];
            check(k.kind === 'comp' ? compEvents(k, 'keys', () => c, meter) : arpEvents(k, 'keys', () => c, meter), meter);
          }
          check(drumEvents(P.drumFill, meter), meter);
          check(drumEvents(P.drumBreak, meter), meter);
        }
      }
    }
  });
});
