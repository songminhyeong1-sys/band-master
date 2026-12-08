// @vitest-environment node
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GENRES, GENRE_IDS, songMusic } from '../../content/genres';
import { initialState } from '../../core/state';
import { renderBar, sectionAt } from '../jam/arrange';
import { jamSpec } from '../jam/spec';
import { GM_BANK_MAX_BYTES, GM_DRUM_KITS, GM_DRUM_NOTES, GM_MELODIC, gmChannel, gmVelocity, toGmEvents } from './gmMap';

describe('gmMap', () => {
  it('사운드폰트는 12 MB 이하', () => {
    expect(statSync('public/soundfont/band-master.sf2').size).toBeLessThanOrEqual(GM_BANK_MAX_BYTES);
  });
  it('스크립트 목록과 같다', () => {
    const src = readFileSync('scripts/make-sf2.mjs', 'utf8');
    for (const p of Object.keys(GM_MELODIC)) expect(src).toContain(`${p}: [`);
    for (const k of GM_DRUM_KITS) expect(src).toMatch(new RegExp(`DRUM_KITS = \\[[^\\]]*\\b${k}\\b`));
    expect(GM_DRUM_NOTES).toContain(49);
  });
  it('장르가 쓰는 프로그램은 모두 묶음에 있다', () => {
    for (const g of GENRE_IDS) for (const p of Object.values(GENRES[g].programs)) expect(GM_MELODIC[p]).toBeDefined();
  });
  it('채널과 세기', () => {
    expect(gmChannel('drums', true)).toBe(9);
    expect(gmChannel('bass', false)).toBe(0);
    expect(gmChannel('tap', true)).toBe(9);
    expect(gmVelocity(0)).toBe(1);
    expect(gmVelocity(1)).toBe(127);
    expect(gmVelocity(0.5)).toBe(64);
  });
  it('음 하나 → 켜기·끄기 한 쌍', () => {
    let id = 0;
    const ev = toGmEvents(1, [{ part: 'bass', ctxTime: 2, durSec: 0.5, midi: 40, vel: 0.8, drum: false }], () => ++id);
    expect(ev.map((e) => [e.type, e.time, e.a, e.part])).toEqual([
      ['on', 2, 40, 1],
      ['off', 2.5, 40, 1],
    ]);
    expect(ev[0].id).toBe(ev[1].id);
  });
  it('잼이 만든 음은 파트 프로그램의 음역 안이다(탭·드럼 제외)', () => {
    const bad: string[] = [];
    for (const genre of GENRE_IDS) {
      const def = GENRES[genre];
      const total = def.form.reduce((a, s) => a + s.bars, 0);
      for (const mastery of [0, 1, 3, 6]) {
        for (let song = 0; song < 6; song++) {
          const s0 = initialState();
          const owned = { ...s0.owned };
          for (const k of Object.keys(owned) as (keyof typeof owned)[]) owned[k] = 100;
          const state = { ...s0, owned, song: { ...s0.song, index: song } };
          const base = jamSpec(state, { genre });
          const spec = { ...base, ...songMusic(song, genre, mastery) };
          // 진행 길이와 형식 길이의 공배수만큼(넉넉히 형식 3바퀴)
          for (let bar = 0; bar < total * 3; bar++) {
            for (const n of renderBar(spec, bar)) {
              if (n.drum || n.part === 'tap' || n.part === 'drums') continue;
              const [lo, hi] = GM_MELODIC[def.programs[n.part as 'bass' | 'rhythm' | 'keys' | 'lead']];
              if (n.midi < lo || n.midi > hi) bad.push(`${genre} m${mastery} 곡${song} 마디${bar}(${sectionAt(def.form, bar).kind}) ${n.part} ${n.midi} 음역 ${lo}-${hi}`);
            }
          }
        }
      }
    }
    expect([...new Set(bad)].slice(0, 20)).toEqual([]);
  });
});
