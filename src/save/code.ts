/**
 * 세이브 코드: 회사·집 PC 사이에 진행을 복사·붙여넣기로 옮긴다.
 * 형식 BM1.<JSON의 UTF-8 base64>.<FNV-1a 8자리>. 체크섬이 안 맞으면 덮어쓰지 않는다.
 */
import type { GameState } from '../core/state';
import { SaveError, fromJSON, toJSON } from './serialize';

const PREFIX = 'BM1';

function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function toBase64(text: string): string {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64(b64: string): string {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function exportCode(s: GameState, now: number): string {
  const json = toJSON(s, now);
  return `${PREFIX}.${toBase64(json)}.${fnv1a(json)}`;
}

export function importCode(code: string): { state: GameState; savedAt: number | null } {
  const parts = code.trim().split('.');
  if (parts.length !== 3 || parts[0] !== PREFIX) throw new SaveError('Band Master 세이브 코드가 아닙니다');
  let json: string;
  try {
    json = fromBase64(parts[1]);
  } catch {
    throw new SaveError('세이브 코드가 깨져 있습니다');
  }
  if (fnv1a(json) !== parts[2]) throw new SaveError('세이브 코드가 중간에 잘렸거나 바뀌었습니다');
  return fromJSON(json);
}
