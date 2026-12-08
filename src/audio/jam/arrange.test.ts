import { describe, expect, it } from 'vitest';
import { GENRES } from '../../content/genres';
import { initialState, type GameState } from '../../core/state';
import { hashSeed, mulberry32 } from '../../core/rng';
import { arrangeBar, chordsForBar, leadScaleFor, renderBar, sectionAt } from './arrange';
import { leadBar } from './lead';
import { PATTERNS } from './patterns';
import { jamSpec } from './spec';

function withOwned(o: Partial<GameState['owned']>): GameState {
  const s = initialState();
  return { ...s, owned: { ...s.owned, ...o } };
}

describe('sectionAt (락 형식 8·8·8·8·4 = 36마디)', () => {
  const form = GENRES.rock.form;
  it.each([
    [0, 'verse', 0, true, false],
    [7, 'verse', 7, false, true],
    [8, 'chorus', 0, true, false],
    [35, 'break', 3, false, true],
    [36, 'verse', 0, true, false],
  ])('마디 %s', (bar, kind, inSec, first, last) => {
    const p = sectionAt(form, bar);
    expect(p.kind).toBe(kind);
    expect(p.barInSection).toBe(inSec);
    expect(p.isFirstBar).toBe(first);
    expect(p.isLastBar).toBe(last);
  });
});

describe('arrangeBar', () => {
  it('악기가 없으면 조용', () => {
    expect(arrangeBar(jamSpec(initialState()), 0)).toEqual([]);
  });
  it('드럼 1대면 드럼만', () => {
    const ev = arrangeBar(jamSpec(withOwned({ drums: 1 })), 8);
    expect(ev.length).toBeGreaterThan(0);
    expect(ev.every((e) => e.part === 'drums')).toBe(true);
  });
  it('벌스는 한 단계 낮다: 드럼 10대(2단계)면 벌스는 킥만', () => {
    const ev = arrangeBar(jamSpec(withOwned({ drums: 10 })), 0);
    expect(new Set(ev.map((e) => e.midi))).toEqual(new Set([36]));
  });
  it('코러스 첫 마디에 크래시(드럼 3단계 이상)', () => {
    const ev = arrangeBar(jamSpec(withOwned({ drums: 25 })), 8);
    expect(ev.some((e) => e.midi === 49 && e.beat === 0)).toBe(true);
  });
  it('섹션 끝 마디는 필(드럼 4단계 이상)', () => {
    const ev = arrangeBar(jamSpec(withOwned({ drums: 50 })), 15);
    expect(ev.some((e) => e.midi === 48)).toBe(true); // tomHi
  });
  it('브레이크에는 리드가 없다', () => {
    const s = withOwned({ drums: 100, bass: 100, rhythm: 100, keys: 100, lead: 100 });
    for (const bar of [32, 33, 34, 35]) expect(arrangeBar(jamSpec(s), bar).some((e) => e.part === 'lead')).toBe(false);
  });
  it('결정적', () => {
    const s = withOwned({ drums: 30, bass: 30, rhythm: 30, keys: 30, lead: 30 });
    expect(renderBar(jamSpec(s), 9)).toEqual(renderBar(jamSpec(s), 9));
  });
  it('블루스 override는 12마디 진행의 V7을 9번째 마디에 쓴다', () => {
    const spec = jamSpec(withOwned({ bass: 1 }), { genre: 'blues' });
    expect(spec.progression.bars[8][0]).toBe('V7');
  });
  it('phrase bar 2 lead gets prevMidi from bar 1', () => {
    let differs = false;
    for (let idx = 0; idx < 20; idx++) {
      const s = withOwned({ lead: 100 });
      const spec = jamSpec({ ...s, song: { ...s.song, index: idx } });
      const bar = 9; // chorus barInSection 1
      const prevNotes = arrangeBar(spec, 8).filter((e) => e.part === 'lead');
      if (!prevNotes.length) continue;
      const prevLast = prevNotes.at(-1)!.midi;
      const style = PATTERNS.rock.lead[5];
      const base = { style, scaleMidis: leadScaleFor(spec, style), chordAt: chordsForBar(spec, bar).chordAt, meter: spec.meter, barInSection: 1 };
      const got = arrangeBar(spec, bar).filter((e) => e.part === 'lead');
      expect(got).toEqual(leadBar({ ...base, rand: mulberry32(hashSeed(spec.seed, 'lead', bar)), prevMidi: prevLast }));
      const noPrev = leadBar({ ...base, rand: mulberry32(hashSeed(spec.seed, 'lead', bar)) });
      if (JSON.stringify(noPrev) !== JSON.stringify(got)) differs = true;
    }
    expect(differs).toBe(true);
  });
});
