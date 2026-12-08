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
export type Voicing = 'power' | 'triad' | 'seventh' | 'shell';
export interface CompPattern { kind: 'comp'; steps: number; hits: string; voicing: Voicing; register: number }
export interface ArpPattern { kind: 'arp'; steps: number; notes: string; register: number }
export type KeysPattern = CompPattern | ArpPattern;

function checkLen(s: string, steps: number): void {
  if (s.length !== steps) throw new Error(`패턴 길이 ${s.length}가 steps ${steps}와 다르다: ${s}`);
}

/** 칸 i에서 시작해 뒤따르는 '-'를 세어 칸 수(1 + 늘이기)를 돌려준다 */
function spanOf(s: string, i: number): number {
  let n = 1;
  while (s[i + n] === '-') n++;
  return n;
}

const DRUM_VEL: Record<string, number> = { X: 0.9, x: 0.7, o: 0.4 };

export function drumEvents(p: DrumPattern, meter: number): NoteEvent[] {
  const unit = meter / p.steps;
  const out: NoteEvent[] = [];
  // 레인은 객체 키 순서대로, 레인 안에서는 왼쪽부터
  for (const [lane, str] of Object.entries(p.lanes) as [DrumLane, string][]) {
    checkLen(str, p.steps);
    for (let i = 0; i < p.steps; i++) {
      const vel = DRUM_VEL[str[i]];
      if (vel === undefined) continue;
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
      const seventh = t.find((x) => x === 10 || x === 11) ?? t[2];
      notes = [r, r + t[1], r + seventh];
      break;
    }
  }
  return notes.sort((a, b) => a - b);
}

export function bassEvents(p: BassPattern, chordAt: ChordAt, nextRoot: number, meter: number): NoteEvent[] {
  checkLen(p.line, p.steps);
  const unit = meter / p.steps;
  const out: NoteEvent[] = [];
  for (let i = 0; i < p.steps; i++) {
    const c = p.line[i];
    if (c === '.' || c === '-') continue;
    const beat = i * unit;
    const chord = chordAt(beat);
    const r = nearestMidi(chord.root, p.register);
    let midi: number;
    switch (c) {
      case 'R': midi = r; break;
      case '3': midi = r + chord.tones[1]; break;
      case '5': midi = r + 7; break;
      case '6': midi = r + 9; break;
      case '7': midi = r + (chord.tones.find((x) => x === 10 || x === 11) ?? 12); break;
      case '8': midi = r + 12; break;
      case 'A': midi = nearestMidi(nextRoot, p.register) - 1; break;
      default: throw new Error(`모르는 베이스 문자: ${c}`);
    }
    const vel = Number.isInteger(beat) ? 0.8 : 0.75;
    out.push({ part: 'bass', beat, dur: unit * spanOf(p.line, i), midi, vel, drum: false });
  }
  return out;
}

export function compEvents(p: CompPattern, part: 'rhythm' | 'keys', chordAt: ChordAt, meter: number): NoteEvent[] {
  checkLen(p.hits, p.steps);
  const unit = meter / p.steps;
  const out: NoteEvent[] = [];
  for (let i = 0; i < p.steps; i++) {
    const c = p.hits[i];
    if (c !== 'X' && c !== 'x') continue;
    const beat = i * unit;
    const dur = unit * spanOf(p.hits, i);
    for (const midi of voice(chordAt(beat), p.voicing, p.register)) {
      out.push({ part, beat, dur, midi, vel: c === 'X' ? 0.75 : 0.5, drum: false });
    }
  }
  return out;
}

export function arpEvents(p: ArpPattern, part: 'keys', chordAt: ChordAt, meter: number): NoteEvent[] {
  checkLen(p.notes, p.steps);
  const unit = meter / p.steps;
  const out: NoteEvent[] = [];
  for (let i = 0; i < p.steps; i++) {
    const c = p.notes[i];
    if (c < '1' || c > '9') continue;
    const beat = i * unit;
    const v = voice(chordAt(beat), 'seventh', p.register);
    const n = Number(c);
    const midi = n <= v.length ? v[n - 1] : v[v.length - 1] + 12;
    out.push({ part, beat, dur: unit * spanOf(p.notes, i), midi, vel: 0.55, drum: false });
  }
  return out;
}
