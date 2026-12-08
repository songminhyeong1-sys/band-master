/**
 * 큰 숫자(break_infinity.js Decimal) 도우미와 화면 표기.
 * 음표·포인트처럼 1e308을 넘을 수 있는 양은 Decimal, 배율처럼 작은 값은 number를 쓴다.
 * 주의: break_infinity의 무한대는 exponent 9e15로, 0으로 나누기는 0으로 나온다 — 0으로 나누지 않는다.
 */
import Decimal, { type DecimalSource } from 'break_infinity.js';

export { Decimal };

export function D(v: DecimalSource): Decimal {
  return new Decimal(v);
}

/** NaN·무한대가 아닌지 */
export function isFiniteD(d: Decimal): boolean {
  return Number.isFinite(d.mantissa) && Number.isFinite(d.exponent) && Math.abs(d.exponent) < 9e15;
}

/** 1,000 미만: 소수 한 자리(내림) · 1,000,000 미만: 쉼표 · 그 이상: 1.23e45(내림) */
export function formatNum(d: Decimal): string {
  if (!isFiniteD(d)) return '?';
  if (d.lt(1000)) return String(Math.floor(d.toNumber() * 10 + 1e-9) / 10);
  if (d.lt(1e6)) return Math.floor(d.toNumber()).toLocaleString('en-US');
  const m = Math.floor(d.mantissa * 100 + 1e-9) / 100;
  return `${m.toFixed(2)}e${d.exponent}`;
}
