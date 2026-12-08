/**
 * 편곡: 마디 번호 → 그 마디의 음 이벤트. 섹션·단계·코드 진행을 합쳐 패턴을 고른다.
 * renderBar는 여기에 BGM 규칙(bgm.ts)까지 적용한 것이다.
 */
import { GENRES, type SectionDef, type SectionKind } from '../../content/genres';
import { hashSeed, mulberry32 } from '../../core/rng';
import { parseNumeral } from '../../music/chord';
import { nearestMidi } from '../../music/pitch';
import { scaleMidis } from '../../music/scale';
import { GM_MELODIC } from '../engine/gmMap';
import { applyBgm, type TimedNote } from './bgm';
import { leadBar } from './lead';
import { arpEvents, bassEvents, compEvents, drumEvents } from './patternFormat';
import { PATTERNS, type LeadStyle } from './patterns';
import type { JamSpec } from './spec';
import type { ChordAt, Level, NoteEvent } from './types';

export interface SectionPos {
  kind: SectionKind;
  barInSection: number;
  sectionBars: number;
  isLastBar: boolean;
  isFirstBar: boolean;
}

/** 곡 형식을 반복해서 마디 번호의 섹션 위치를 구한다 */
export function sectionAt(form: readonly SectionDef[], bar: number): SectionPos {
  const total = form.reduce((a, s) => a + s.bars, 0);
  let b = ((bar % total) + total) % total;
  for (const sec of form) {
    if (b < sec.bars) {
      return { kind: sec.kind, barInSection: b, sectionBars: sec.bars, isLastBar: b === sec.bars - 1, isFirstBar: b === 0 };
    }
    b -= sec.bars;
  }
  throw new Error('곡 형식이 비었다');
}

/** 마디의 코드 함수와 다음 마디 첫 코드의 근음 */
export function chordsForBar(spec: JamSpec, bar: number): { chordAt: ChordAt; nextRoot: number } {
  const bars = spec.progression.bars;
  const n = bars.length;
  const cur = bars[((bar % n) + n) % n].map((x) => parseNumeral(x, spec.keyPc));
  const next = parseNumeral(bars[(((bar + 1) % n) + n) % n][0], spec.keyPc);
  const chordAt: ChordAt = (beat) => (cur.length > 1 && beat >= spec.meter / 2 ? cur[1] : cur[0]);
  return { chordAt, nextRoot: next.root };
}

/** 섹션에 따른 이 악기의 실제 단계(0이면 조용). 브레이크는 호출하는 쪽이 따로 다룬다 */
function sectionLevel(level: Level, kind: SectionKind): number {
  if (level === 0) return 0;
  return kind === 'verse' ? Math.max(1, level - 1) : level;
}

/** 리드가 쓰는 음계의 midi 목록(장조/단조는 진행의 첫 화음으로 정한다) */
export function leadScaleFor(spec: JamSpec, style: LeadStyle): number[] {
  const genre = GENRES[spec.genre];
  const firstNumeral = spec.progression.bars[0][0];
  const first = parseNumeral(firstNumeral, spec.keyPc);
  // 임시표(b·#)를 뺀 첫 글자가 대문자면 장조 진행
  const degreeChar = firstNumeral.replace(/^[b#]/, '')[0];
  const isMajor = degreeChar === degreeChar.toUpperCase();
  return isMajor
    ? scaleMidis(spec.keyPc, genre.leadScale, style.register[0], style.register[1])
    : scaleMidis(first.root, genre.leadScaleMinor, style.register[0], style.register[1]);
}

/** 이 마디의 리드 음(프레이즈 이어짐을 위해 앞 마디를 재귀로 계산) */
function leadForBar(spec: JamSpec, bar: number): NoteEvent[] {
  const pos = sectionAt(GENRES[spec.genre].form, bar);
  if (pos.kind === 'break') return [];
  const level = sectionLevel(spec.levels.lead, pos.kind);
  if (level === 0) return [];
  const style = PATTERNS[spec.genre].lead[level as 1 | 2 | 3 | 4 | 5];
  const scale = leadScaleFor(spec, style);

  let prevMidi: number | undefined;
  const posInPhrase = pos.barInSection % style.phraseEvery;
  if (posInPhrase > 0 && posInPhrase < style.phraseBars) {
    const prev = leadForBar(spec, bar - 1);
    if (prev.length) prevMidi = prev[prev.length - 1].midi;
  }
  const { chordAt } = chordsForBar(spec, bar);
  return leadBar({
    style,
    scaleMidis: scale,
    chordAt,
    meter: spec.meter,
    barInSection: pos.barInSection,
    rand: mulberry32(hashSeed(spec.seed, 'lead', bar)),
    prevMidi,
  });
}

/** 마디 하나의 음(스윙·휴머나이즈·세기 상한 적용 전, beat 기준) */
export function arrangeBar(spec: JamSpec, bar: number): NoteEvent[] {
  const genre = GENRES[spec.genre];
  const pats = PATTERNS[spec.genre];
  const pos = sectionAt(genre.form, bar);
  const { chordAt, nextRoot } = chordsForBar(spec, bar);
  const meter = spec.meter;
  const isBreak = pos.kind === 'break';
  const out: NoteEvent[] = [];

  const dL = spec.levels.drums;
  if (dL > 0) {
    if (isBreak) {
      out.push(...drumEvents(pats.drumBreak, meter));
    } else if (pos.isLastBar && dL >= 4) {
      out.push(...drumEvents(pats.drumFill, meter));
    } else {
      out.push(...drumEvents(pats.drums[sectionLevel(dL, pos.kind) as 1 | 2 | 3 | 4 | 5], meter));
    }
    if (pos.kind === 'chorus' && pos.isFirstBar && dL >= 3) {
      out.push({ part: 'drums', beat: 0, dur: 1, midi: 49, vel: 0.7, drum: true });
    }
  }

  const bL = spec.levels.bass;
  if (bL > 0) {
    if (isBreak) {
      const root = nearestMidi(chordAt(0).root, pats.bass[1].register);
      out.push({ part: 'bass', beat: 0, dur: meter, midi: root, vel: 0.6, drum: false });
    } else {
      out.push(...bassEvents(pats.bass[sectionLevel(bL, pos.kind) as 1 | 2 | 3 | 4 | 5], chordAt, nextRoot, meter));
    }
  }

  const rL = spec.levels.rhythm;
  if (rL > 0) {
    const lv = isBreak ? 1 : sectionLevel(rL, pos.kind);
    out.push(...compEvents(pats.rhythm[lv as 1 | 2 | 3 | 4 | 5], 'rhythm', chordAt, meter));
  }

  const kL = spec.levels.keys;
  if (kL > 0) {
    const lv = isBreak ? 1 : sectionLevel(kL, pos.kind);
    const p = pats.keys[lv as 1 | 2 | 3 | 4 | 5];
    out.push(...(p.kind === 'comp' ? compEvents(p, 'keys', chordAt, meter) : arpEvents(p, 'keys', chordAt, meter)));
  }

  out.push(...leadForBar(spec, bar));
  return foldIntoRange(out, genre.programs);
}

/**
 * 파트 프로그램의 음역(GM_MELODIC) 밖의 음을 옥타브로 접어 넣는다(음역 밖 음은 사운드폰트에 없어 소리가 안 남).
 * 같은 파트·같은 박의 음(코드)은 한 덩어리로 옮겨 보이싱을 유지한다. 드럼·탭은 건드리지 않는다.
 */
function foldIntoRange(events: NoteEvent[], programs: Record<string, number>): NoteEvent[] {
  const groups = new Map<string, NoteEvent[]>();
  for (const e of events) {
    if (e.drum || e.part === 'drums' || e.part === 'tap') continue;
    const key = `${e.part}@${e.beat}`;
    const g = groups.get(key);
    if (g) g.push(e);
    else groups.set(key, [e]);
  }
  const out = events.slice();
  for (const g of groups.values()) {
    const range = GM_MELODIC[programs[g[0].part]];
    if (!range) continue;
    const [lo, hi] = range;
    let shift = 0;
    const min = Math.min(...g.map((e) => e.midi));
    const max = Math.max(...g.map((e) => e.midi));
    while (min + shift < lo && max + shift + 12 <= hi) shift += 12;
    while (max + shift > hi && min + shift - 12 >= lo) shift -= 12;
    if (shift === 0) continue;
    for (const e of g) out[out.indexOf(e)] = { ...e, midi: e.midi + shift };
  }
  return out;
}

/** arrangeBar + bgm 규칙(applyBgm) — 스케줄러가 부르는 것 */
export function renderBar(spec: JamSpec, bar: number): TimedNote[] {
  return applyBgm(arrangeBar(spec, bar), GENRES[spec.genre].swing, mulberry32(hashSeed(spec.seed, 'bgm', bar)));
}
