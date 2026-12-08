/**
 * SF2(GeneralUser GS 일부) 백엔드의 대응표: 파트 → 워크릿 출력·채널, 장르 → 프로그램, 세기 변환.
 * GM_MELODIC·GM_DRUM_KITS는 scripts/make-sf2.mjs와 같아야 한다(gmMap.test.ts가 스크립트 글을 읽어 확인).
 * 예) bass 음 → 출력 1, 채널 0 / 드럼 음 → 출력 0, 채널 9
 */
import type { DrumKit, GenreDef } from '../../content/genres';
import type { Part } from '../jam/types';
import type { ScheduledNote } from './scheduler';
import type { GmEvent } from './gmQueue';

export const GM_BANK_PATH = 'soundfont/band-master.sf2';
export const GM_BANK_MAX_BYTES = 12 * 1024 * 1024;
/** 워크릿 출력 순서 = 파트 */
export const GM_PARTS: readonly Part[] = ['drums', 'bass', 'rhythm', 'keys', 'lead', 'tap'];
export const GM_KIT_PROGRAM: Record<DrumKit, number> = { standard: 0, jazz: 32, brush: 40 };
/** 탭 소리 프로그램: 일렉 피아노 */
export const TAP_PROGRAM = 4;
export const GM_REVERB_SEND = 20;

/** make-sf2.mjs와 같아야 한다: 프로그램 → [낮은 음, 높은 음] */
export const GM_MELODIC: Record<number, readonly [number, number]> = {
  0: [36, 96],
  4: [36, 96],
  16: [36, 96],
  27: [40, 88],
  29: [40, 88],
  30: [40, 88],
  32: [28, 60],
  33: [28, 60],
  34: [28, 60],
  89: [36, 96],
};
export const GM_DRUM_KITS: readonly number[] = [0, 32, 40];
export const GM_DRUM_NOTES: readonly number[] = [35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 53];

const DRUM_CHANNEL = 9;

/** 파트 → 채널: 드럼 9, 그 밖 0. 탭의 드럼 소리(사이드스틱)는 탭 출력의 채널 9 */
export function gmChannel(_part: Part, drum: boolean): number {
  return drum ? DRUM_CHANNEL : 0;
}

/** 세기 0~1 → MIDI 세기 1~127(반올림, 범위 자름) */
export function gmVelocity(v: number): number {
  if (!Number.isFinite(v)) return 1;
  return Math.min(127, Math.max(1, Math.round(v * 127)));
}

/** ScheduledNote → 켜기·끄기 한 쌍(id는 nextId()로 짝을 맺음) */
export function toGmEvents(handle: number, notes: readonly ScheduledNote[], nextId: () => number): GmEvent[] {
  const out: GmEvent[] = [];
  for (const n of notes) {
    const part = GM_PARTS.indexOf(n.part);
    if (part < 0) continue;
    const channel = gmChannel(n.part, n.drum);
    const id = nextId();
    out.push(
      { time: n.ctxTime, part, handle, type: 'on', channel, a: n.midi, b: gmVelocity(n.vel), id },
      { time: n.ctxTime + n.durSec, part, handle, type: 'off', channel, a: n.midi, b: 0, id },
    );
  }
  return out;
}

/** 장르 → 파트별 program·CC7(100)·CC91(GM_REVERB_SEND) 설정 이벤트(시각 ctxTime) */
export function genreSetupEvents(handle: number, genre: GenreDef, ctxTime: number): GmEvent[] {
  const kit = GM_KIT_PROGRAM[genre.kit];
  const out: GmEvent[] = [];
  GM_PARTS.forEach((p, part) => {
    // [채널, 프로그램]: 드럼 출력은 채널 9만, 탭은 선율(채널 0)과 사이드스틱용 표준 킷(채널 9)
    const setups: [number, number][] =
      p === 'drums' ? [[DRUM_CHANNEL, kit]] : p === 'tap' ? [[0, TAP_PROGRAM], [DRUM_CHANNEL, GM_KIT_PROGRAM.standard]] : [[0, genre.programs[p]]];
    for (const [channel, program] of setups) {
      const base = { time: ctxTime, part, handle, channel, id: 0 };
      out.push({ ...base, type: 'program', a: program, b: 0 }, { ...base, type: 'cc', a: 7, b: 100 }, { ...base, type: 'cc', a: 91, b: GM_REVERB_SEND });
    }
  });
  return out;
}
