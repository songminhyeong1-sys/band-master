/**
 * 박자 격자 계산. 시각은 ms, originMs = 1박째(박 번호 0)의 시각.
 * 계획 2에서 오디오 시계를 같은 기준으로 맞춘다.
 */

export function beatMs(bpm: number): number {
  return 60000 / bpm;
}

/** 가장 가까운 박 번호와 그 박에서 얼마나 벗어났는지(ms, 음수 = 이름) */
export function nearestBeat(tMs: number, originMs: number, bpm: number): { beat: number; offsetMs: number } {
  const b = beatMs(bpm);
  const pos = (tMs - originMs) / b;
  const beat = Math.round(pos);
  return { beat, offsetMs: (pos - beat) * b };
}

/** 16분음표 칸 번호(한 박 = 4칸) */
export function slotIndex(tMs: number, originMs: number, bpm: number): number {
  return Math.floor((tMs - originMs) / (beatMs(bpm) / 4));
}

/** 지금 마디 안에서 몇 번째 박인지(0~3, 4/4박자) */
export function beatInBar(tMs: number, originMs: number, bpm: number): number {
  const i = Math.floor((tMs - originMs) / beatMs(bpm));
  return ((i % 4) + 4) % 4;
}
