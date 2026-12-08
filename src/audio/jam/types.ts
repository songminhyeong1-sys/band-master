/**
 * 잼 공용 타입: 파트, 단계, 음 이벤트.
 */
import type { InstrumentId } from '../../content/instruments';
import type { Chord } from '../../music/chord';

export type Part = InstrumentId | 'tap';
export type Level = 0 | 1 | 2 | 3 | 4 | 5;

export interface NoteEvent {
  part: Part;
  /** 마디 시작부터 박 단위(스윙 적용 전) */
  beat: number;
  /** 길이(박) */
  dur: number;
  midi: number;
  /** 0~1 */
  vel: number;
  /** GM 드럼 번호면 true */
  drum: boolean;
}

/** 박 → 그 자리 코드(마디 안 코드가 둘이면 2박에서 바뀜) */
export type ChordAt = (beat: number) => Chord;

/** 보유 수가 이 값 이상이면 한 단계 오른다 */
export const LEVEL_THRESHOLDS: readonly number[] = [1, 10, 25, 50, 100];

/** 보유 수 → 단계(0 = 안 들림) */
export function levelOf(owned: number): Level {
  let level = 0;
  for (const t of LEVEL_THRESHOLDS) if (owned >= t) level++;
  return level as Level;
}
