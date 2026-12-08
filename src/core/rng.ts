/**
 * 공용 난수. 같은 seed면 늘 같은 수열이라 테스트·곡 음악 정하기에 쓴다.
 */

/** 같은 seed면 늘 같은 난수열(0 이상 1 미만) */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 문자열·숫자를 FNV-1a 32비트로 섞은 부호 없는 정수(같은 입력 → 같은 값). 각 인자에 길이를 붙여 경계를 구분한다 */
export function hashSeed(...parts: (number | string)[]): number {
  let h = 0x811c9dc5;
  const text = parts
    .map((p) => (typeof p === 'number' ? `n${String(p).length}:${p}` : `s${p.length}:${p}`))
    .join('');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
