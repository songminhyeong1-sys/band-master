/** 화면용 시간 표기: 45초 · 2분 · 1시간 5분 */
export function formatDuration(sec: number): string {
  const s = Math.floor(sec);
  if (s < 60) return `${s}초`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}
