/**
 * 패턴 문자열 해석기. 모든 패턴은 한 마디(meter 박)를 steps칸으로 나눈 문자열이다.
 * 칸 하나 = meter / steps 박. 문자열 길이가 steps와 다르면 Error.
 */
import type { Chord } from '../../music/chord';
import { nearestMidi } from '../../music/pitch';
import type { ChordAt, NoteEvent } from './types';

export type DrumLane = 'kick' | 'snare' | 'hat' | 'openHat' | 'ride' | 'crash' | 'sidestick' | 'tomHi' | 'tomLo';
export const DRUM_NOTE: Record<DrumLane, number> = {
  kick: 36, snare: 38, hat: 42, openHat: 46, ride: 51, crash: 49, sidestick: 37, tomHi: 48, tomLo: 45,
};
export interface DrumPattern { steps: number; lanes: Partial<Record<DrumLane, string>> }
export interface BassPattern { steps: number; line: string; register: number }
export type Voicing = 'power' | 'triad' | 'seventh' | 'shell' | 'upper';
export interface CompPattern { kind: 'comp'; steps: number; hits: string; voicing: Voicing; register: number }
export interface ArpPattern { kind: 'arp'; steps: number; notes: string; register: number }
export type KeysPattern = CompPattern | ArpPattern;

function checkLen(s: string, steps: number): void {
  if (s.length !== steps) throw new Error(`패턴 길이 ${s.length}가 steps ${steps}와 다르다: ${s}`);
}

/** 칸 하나가 낸 소리(늘이기·다시 치기를 합친 결과) */
interface Hit { sym: string; beat: number; dur: number; chord: Chord; vel: number }

/**
 * 한 줄 패턴을 소리 목록으로 푼다. hits에 든 문자는 새로 치고, '-'는 앞 음을 늘이며, '.'는 쉰다.
 * 늘이는 도중 chordAt이 달라지면(마디 안에서 코드가 바뀜) 늘이던 음을 끊고 같은 문자를 새 코드로 다시 친다.
 * 그 밖의 문자는 Error.
 */
function walk(str: string, steps: number, meter: number, chordAt: ChordAt, hits: string, who: string, velOf: (sym: string, beat: number) => number): Hit[] {
  checkLen(str, steps);
  const unit = meter / steps;
  const out: Hit[] = [];
  let cur: Hit | null = null;
  for (let i = 0; i < steps; i++) {
    const c = str[i];
    const beat = i * unit;
    if (c === '.') {
      cur = null;
    } else if (c === '-') {
      if (!cur) continue;
      const chord = chordAt(beat);
      if (sameChord(chord, cur.chord)) {
        cur.dur += unit;
      } else {
        cur = { sym: cur.sym, beat, dur: unit, chord, vel: cur.vel }; // 세기는 처음 친 것과 같게
        out.push(cur);
      }
    } else if (hits.includes(c)) {
      cur = { sym: c, beat, dur: unit, chord: chordAt(beat), vel: velOf(c, beat) };
      out.push(cur);
    } else {
      throw new Error(`모르는 ${who} 문자: ${c}`);
    }
  }
  return out;
}

function sameChord(a: Chord, b: Chord): boolean {
  return a.root === b.root && a.tones.length === b.tones.length && a.tones.every((t, k) => t === b.tones[k]);
}

const DRUM_VEL: Record<string, number> = { X: 0.9, x: 0.7, o: 0.4 };

export function drumEvents(p: DrumPattern, meter: number): NoteEvent[] {
  const unit = meter / p.steps;
  const out: NoteEvent[] = [];
  // 레인은 객체 키 순서대로, 레인 안에서는 왼쪽부터
  for (const [lane, str] of Object.entries(p.lanes) as [DrumLane, string][]) {
    checkLen(str, p.steps);
    for (let i = 0; i < p.steps; i++) {
      if (str[i] === '.') continue;
      const vel = DRUM_VEL[str[i]];
      if (vel === undefined) throw new Error(`모르는 드럼 문자: ${str[i]}`);
      out.push({ part: 'drums', beat: i * unit, dur: unit, midi: DRUM_NOTE[lane], vel, drum: true });
    }
  }
  return out;
}

export function voice(chord: Chord, voicing: Voicing, register: number): number[] {
  const r = nearestMidi(chord.root, register);
  const t = chord.tones;
  let notes: number[];
  switch (voicing) {
    case 'power':
      notes = [r, r + 7, r + 12];
      break;
    case 'triad':
      notes = t.slice(0, 3).map((x) => r + x);
      break;
    case 'seventh':
      notes = t.length >= 4 ? t.slice(0, 4).map((x) => r + x) : [...t.map((x) => r + x), r + 12];
      break;
    case 'shell': {
      // 7음이 없으면 t[2], 그것도 없으면(파워코드) 5음. 겹치는 음은 하나로
      const seventh = t.find((x) => x === 10 || x === 11) ?? t[2] ?? 7;
      notes = [...new Set([r, r + t[1], r + seventh])];
      break;
    }
    case 'upper': {
      // 근음 없이 3음·7음·9음(펑크 컴핑). 7음이 없으면 t[2](파워코드면 5음), 9음(14)이 없으면 옥타브. 겹치는 음은 하나로
      const seventh = t.find((x) => x === 10 || x === 11) ?? t[2] ?? 7;
      const top = t.includes(14) ? 14 : 12;
      notes = [...new Set([r + t[1], r + seventh, r + top])];
      break;
    }
  }
  return notes.sort((a, b) => a - b);
}

export function bassEvents(p: BassPattern, chordAt: ChordAt, nextRoot: number, meter: number): NoteEvent[] {
  const velOf = (_: string, beat: number) => (Number.isInteger(beat) ? 0.8 : 0.75);
  return walk(p.line, p.steps, meter, chordAt, 'R35678A', '베이스', velOf).map((h) => {
    const chord = h.chord;
    const r = nearestMidi(chord.root, p.register);
    let midi: number;
    switch (h.sym) {
      case 'R': midi = r; break;
      case '3': midi = r + chord.tones[1]; break;
      // 코드의 5음(감화음이면 b5, 5음이 없으면 완전5도)
      case '5': midi = r + (chord.tones.find((x) => x >= 6 && x <= 8) ?? 7); break;
      case '6': midi = r + 9; break;
      case '7': midi = r + (chord.tones.find((x) => x === 10 || x === 11) ?? 12); break;
      case '8': midi = r + 12; break;
      default: midi = nearestMidi(nextRoot, p.register) - 1; break; // 'A'
    }
    return { part: 'bass', beat: h.beat, dur: h.dur, midi, vel: h.vel, drum: false };
  });
}

export function compEvents(p: CompPattern, part: 'rhythm' | 'keys', chordAt: ChordAt, meter: number): NoteEvent[] {
  const velOf = (sym: string) => (sym === 'X' ? 0.75 : 0.5);
  const out: NoteEvent[] = [];
  for (const h of walk(p.hits, p.steps, meter, chordAt, 'Xx', '컴핑', velOf)) {
    for (const midi of voice(h.chord, p.voicing, p.register)) {
      out.push({ part, beat: h.beat, dur: h.dur, midi, vel: h.vel, drum: false });
    }
  }
  return out;
}

export function arpEvents(p: ArpPattern, part: 'keys', chordAt: ChordAt, meter: number): NoteEvent[] {
  return walk(p.notes, p.steps, meter, chordAt, '123456789', '아르페지오', () => 0.55).map((h) => {
    const v = voice(h.chord, 'seventh', p.register);
    const n = Number(h.sym);
    const midi = n <= v.length ? v[n - 1] : v[v.length - 1] + 12;
    return { part, beat: h.beat, dur: h.dur, midi, vel: h.vel, drum: false };
  });
}
