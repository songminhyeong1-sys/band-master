/**
 * 음 이름 ↔ 피치 클래스(0~11, C=0), MIDI 번호 계산.
 */
export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const NAME_TO_PC: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};

/** 'C', 'C#', 'Db', … 'B' → 0~11. 모르는 이름은 Error */
export function pcOf(name: string): number {
  // 'constructor' 같은 프로토타입 속성 이름은 거른다
  const pc = Object.hasOwn(NAME_TO_PC, name) ? NAME_TO_PC[name] : undefined;
  if (pc === undefined) throw new Error(`모르는 음 이름: ${name}`);
  return pc;
}

export function nameOf(pc: number): string {
  return NOTE_NAMES[((pc % 12) + 12) % 12];
}

/** 피치 클래스가 pc인 MIDI 중 target에 가장 가까운 것(같이 가까우면 낮은 쪽) */
export function nearestMidi(pc: number, target: number): number {
  const p = ((pc % 12) + 12) % 12;
  const base = target - (((target % 12) + 12) % 12) + p; // target과 같은 옥타브의 pc
  const candidates = [base - 12, base, base + 12];
  let best = candidates[0];
  for (const c of candidates) if (Math.abs(c - target) < Math.abs(best - target)) best = c;
  return best;
}
