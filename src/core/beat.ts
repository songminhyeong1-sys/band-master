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
  // Math.round(-0.2)은 -0: 박 번호를 저장·비교·표시할 때 헷갈리지 않게 +0으로 맞춘다(+ 0)
  const beat = Math.round(pos) + 0;
  return { beat, offsetMs: (pos - beat) * b };
}

/** 지금 마디 안에서 몇 번째 박인지(0 ~ meter-1, 기본 4/4박자) */
export function beatInBar(tMs: number, originMs: number, bpm: number, meter = 4): number {
  const i = Math.floor((tMs - originMs) / beatMs(bpm));
  return ((i % meter) + meter) % meter;
}
