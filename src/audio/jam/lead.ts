/**
 * 리드 프레이즈 생성. 순수 함수 — 같은 입력(rand 포함)이면 같은 결과.
 */
import type { LeadStyle } from './patterns';
import type { ChordAt, NoteEvent } from './types';

export interface LeadContext {
  style: LeadStyle;
  /** 장르 리드 스케일 × 키, style.register 안 */
  scaleMidis: readonly number[];
  chordAt: ChordAt;
  meter: number;
  barInSection: number;
  rand: () => number;
  /** 앞 마디 마지막 음(프레이즈 이어짐). 없으면 프레이즈 첫 음 규칙 */
  prevMidi?: number;
}

/** 스케일 음 중 target에 가장 가까운 칸 번호(같으면 낮은 쪽) */
function nearestIndex(scale: readonly number[], target: number, ok: (m: number) => boolean = () => true): number {
  let best = -1;
  for (let i = 0; i < scale.length; i++) {
    if (!ok(scale[i])) continue;
    if (best < 0 || Math.abs(scale[i] - target) < Math.abs(scale[best] - target)) best = i;
  }
  return best;
}

/** 이 마디의 리드 음. 프레이즈 밖이면 [] */
export function leadBar(ctx: LeadContext): NoteEvent[] {
  const { style, scaleMidis: scale, chordAt, meter, barInSection, rand } = ctx;
  const posInPhrase = barInSection % style.phraseEvery;
  if (posInPhrase >= style.phraseBars || scale.length === 0) return [];
  const isLastBar = posInPhrase === style.phraseBars - 1;

  const isChordTone = (beat: number) => {
    const chord = chordAt(beat);
    const pcs = new Set(chord.tones.map((t) => (chord.root + t) % 12));
    return (m: number) => pcs.has(((m % 12) + 12) % 12);
  };
  /** 코드 구성음 스케일 칸 중 target에 가장 가까운 칸(없으면 그냥 가장 가까운 스케일 칸) */
  const snapIndex = (beat: number, target: number) => {
    const i = nearestIndex(scale, target, isChordTone(beat));
    return i >= 0 ? i : nearestIndex(scale, target);
  };

  const cell = style.cells[Math.min(style.cells.length - 1, Math.floor(rand() * style.cells.length))];
  const unit = meter / 8;

  // 칸 문자열 → 음 시작 칸과 길이
  const notes: { beat: number; dur: number }[] = [];
  if (!/^[x.\-]+$/.test(cell)) throw new Error(`리드 칸에 모르는 문자: ${cell}`);
  for (let i = 0; i < cell.length; i++) {
    if (cell[i] === 'x') notes.push({ beat: i * unit, dur: unit });
    else if (cell[i] === '-' && notes.length && Math.abs(notes[notes.length - 1].beat + notes[notes.length - 1].dur - i * unit) < 1e-9) {
      notes[notes.length - 1].dur += unit;
    }
  }
  if (!notes.length) return [];

  const centre = (style.register[0] + style.register[1]) / 2;
  const startsPhrase = posInPhrase === 0 || ctx.prevMidi === undefined;
  let prevIdx = startsPhrase ? snapIndex(notes[0].beat, centre) : nearestIndex(scale, ctx.prevMidi!);

  const out: NoteEvent[] = [];
  notes.forEach((n, k) => {
    let idx: number;
    if (k === 0 && startsPhrase) {
      idx = prevIdx;
    } else {
      const span = style.maxStep * 2; // 0 제외 후보 수
      const pick = Math.floor(rand() * span);
      const delta = pick < style.maxStep ? pick - style.maxStep : pick - style.maxStep + 1;
      idx = Math.max(0, Math.min(scale.length - 1, prevIdx + delta));
    }
    const strong = Number.isInteger(n.beat) && n.beat % 2 === 0;
    const isLast = k === notes.length - 1;
    if (strong || (isLast && isLastBar)) idx = snapIndex(n.beat, scale[idx]);
    prevIdx = idx;
    const dur = isLast && isLastBar ? meter - n.beat : n.dur;
    out.push({ part: 'lead', beat: n.beat, dur, midi: scale[idx], vel: 0.68 + rand() * 0.12, drum: false });
  });
  return out;
}
