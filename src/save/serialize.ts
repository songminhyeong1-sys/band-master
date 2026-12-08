/**
 * 세이브 JSON ↔ GameState. 형식: { version, savedAt, state }. 큰 숫자는 문자열.
 * 버전을 올릴 때는 MIGRATIONS[예전 버전]에 변환 함수를 더한다.
 * 패드 기억은 저장하지 않는다(박자 기준점이 세션마다 바뀜).
 */
import { INSTRUMENT_IDS } from '../content/instruments';
import { D, type Decimal } from '../core/num';
import { initialPad, initialState, isStateFinite, type GameState, type Owned } from '../core/state';

export const SAVE_VERSION = 1;

export class SaveError extends Error {}

/** 이 게임보다 새 버전이 만든 세이브. 깨진 것이 아니므로 덮어쓰면 안 된다 */
export class NewerVersionError extends SaveError {}

type Raw = Record<string, unknown>;

/** MIGRATIONS[v]: 버전 v 세이브의 state → 버전 v+1 */
const MIGRATIONS: Record<number, (s: Raw) => Raw> = {};

export function toJSON(s: GameState, savedAt: number): string {
  const state = {
    notes: s.notes.toString(),
    songEarned: s.songEarned.toString(),
    totalEarned: s.totalEarned.toString(),
    owned: s.owned,
    upgrades: s.upgrades,
    compositionPoints: s.compositionPoints.toString(),
    songsCompleted: s.songsCompleted,
    song: s.song,
    playTimeSec: s.playTimeSec,
  };
  return JSON.stringify({ version: SAVE_VERSION, savedAt, state });
}

function asRaw(v: unknown): Raw {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {};
}

function dec(v: unknown, fallback: Decimal): Decimal {
  if (v === undefined) return fallback;
  if (typeof v !== 'string' && typeof v !== 'number') throw new SaveError('세이브 숫자를 읽을 수 없습니다');
  try {
    return D(v);
  } catch {
    throw new SaveError('세이브 숫자를 읽을 수 없습니다');
  }
}

function num(v: unknown, fallback: number): number {
  if (v === undefined) return fallback;
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new SaveError('세이브 숫자가 깨져 있습니다');
  return v;
}

/** 문자열만, 중복은 버리고 처음 나온 순서를 지킨다. 모르는 id는 새 버전 세이브일 수 있어 지킨다 */
function readUpgrades(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const u of v) {
    if (typeof u === 'string' && !out.includes(u)) out.push(u);
  }
  return out;
}

export function fromJSON(text: string): { state: GameState; savedAt: number | null } {
  let raw: Raw;
  try {
    raw = asRaw(JSON.parse(text));
  } catch {
    throw new SaveError('세이브를 읽을 수 없습니다');
  }
  const version = raw.version;
  if (typeof version !== 'number') throw new SaveError('세이브 형식이 아닙니다');
  if (version > SAVE_VERSION) throw new NewerVersionError('더 새 버전 게임의 세이브입니다. 게임을 새로 고침해 주세요');
  if (raw.state === null || typeof raw.state !== 'object' || Array.isArray(raw.state)) {
    throw new SaveError('세이브 형식이 아닙니다');
  }
  let s = raw.state as Raw;
  for (let v = version; v < SAVE_VERSION; v++) {
    const migrate = MIGRATIONS[v];
    if (!migrate) throw new SaveError(`버전 ${v} 세이브는 바꿀 수 없습니다`);
    s = migrate(s);
  }
  const base = initialState();
  const ownedRaw = asRaw(s.owned);
  const owned = Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, num(ownedRaw[id], 0)])) as Owned;
  const songRaw = asRaw(s.song);
  const state: GameState = {
    notes: dec(s.notes, base.notes),
    songEarned: dec(s.songEarned, base.songEarned),
    totalEarned: dec(s.totalEarned, base.totalEarned),
    owned,
    upgrades: readUpgrades(s.upgrades),
    compositionPoints: dec(s.compositionPoints, base.compositionPoints),
    songsCompleted: num(s.songsCompleted, 0),
    song: {
      index: num(songRaw.index, base.song.index),
      bpm: num(songRaw.bpm, base.song.bpm),
      meter: num(songRaw.meter, base.song.meter),
    },
    pad: initialPad(),
    playTimeSec: num(s.playTimeSec, 0),
  };
  if (!isStateFinite(state)) throw new SaveError('세이브 숫자가 깨져 있습니다');
  return { state, savedAt: typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) ? raw.savedAt : null };
}
