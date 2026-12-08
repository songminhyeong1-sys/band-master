/**
 * 세이브 JSON ↔ GameState. 형식: { version, savedAt, state }. 큰 숫자는 문자열.
 * 버전을 올릴 때는 MIGRATIONS[예전 버전]에 변환 함수를 더한다.
 * 패드·루퍼 기억은 저장하지 않는다(박자 기준점이 세션마다 바뀜).
 */
import { INSTRUMENT_IDS } from '../content/instruments';
import { HISTORY_MAX } from '../content/balance';
import { GAME_GENRE_IDS, type GameGenreId } from '../content/genreRules';
import { PEDAL_IDS, PEDAL_MAX_LEVEL, type PedalId } from '../content/pedals';
import { D, type Decimal } from '../core/num';
import {
  initialLooper,
  initialPad,
  initialState,
  isStateFinite,
  normalizeMinPoints,
  type GameState,
  type ManagerId,
  type Owned,
  type SongRecord,
} from '../core/state';
import { isGenreUnlocked, pedalSlots } from '../core/unlocks';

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
    fans: s.fans.toString(),
    tree: s.tree,
    pedals: s.pedals,
    equipped: s.equipped,
    albumsReleased: s.albumsReleased,
    album: { songs: s.album.songs, pointsEarned: s.album.pointsEarned.toString(), genresUsed: s.album.genresUsed },
    genre: s.genre,
    nextGenre: s.nextGenre,
    mastery: s.mastery,
    managers: s.managers,
    autoComplete: s.autoComplete,
    history: s.history,
    endingSeen: s.endingSeen,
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

function isGenre(v: unknown): v is GameGenreId {
  return typeof v === 'string' && (GAME_GENRE_IDS as readonly string[]).includes(v);
}

function isPedal(v: unknown): v is PedalId {
  return typeof v === 'string' && (PEDAL_IDS as readonly string[]).includes(v);
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function genreOr(v: unknown, fallback: GameGenreId): GameGenreId {
  return isGenre(v) ? v : fallback;
}

/** 중복 없이, 알려진 것만 */
function readKnown<T extends string>(v: unknown, ok: (x: unknown) => x is T): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  for (const x of v) {
    if (ok(x) && !out.includes(x)) out.push(x);
  }
  return out;
}

/** 모든 키를 0으로 채우고 알려진 키만 읽는다 */
function readCounts<K extends string>(ids: readonly K[], v: unknown): Record<K, number> {
  const raw = asRaw(v);
  return Object.fromEntries(ids.map((id) => [id, num(raw[id], 0)])) as Record<K, number>;
}

const isFin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** 항목 하나를 필드마다 검증한다. 하나라도 틀리면 null(그 항목만 버림) */
function readRecord(v: unknown): SongRecord | null {
  const r = asRaw(v);
  if (!isGenre(r.genre) || typeof r.progressionId !== 'string') return null;
  const { index, keyPc, bpm, meter, points, completedAt } = r;
  if (!isFin(index) || !Number.isInteger(index) || index < 0) return null;
  if (!isFin(keyPc) || !Number.isInteger(keyPc) || keyPc < 0 || keyPc > 11) return null;
  if (!isFin(bpm) || bpm <= 0) return null;
  if (!isFin(meter) || !Number.isInteger(meter) || meter < 1) return null;
  if (!isFin(points) || points < 0) return null;
  if (!isFin(completedAt)) return null;
  return { index, genre: r.genre, keyPc, progressionId: r.progressionId, bpm, meter, points, completedAt };
}

function readHistory(v: unknown): SongRecord[] {
  if (!Array.isArray(v)) return [];
  const out: SongRecord[] = [];
  for (const x of v) {
    const rec = readRecord(x);
    if (rec) out.push(rec);
  }
  return out.slice(-HISTORY_MAX);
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
  const albumRaw = asRaw(s.album);
  const managersRaw = asRaw(s.managers);
  const autoRaw = asRaw(s.autoComplete);
  const managerIds: ManagerId[] = ['managerRhythm', 'managerHarmony', 'managerLead', 'autoUpgrades'];
  const pedals = readCounts(PEDAL_IDS, s.pedals);
  // 레벨은 0~최대로 맞춘다(소수는 아래 isStateFinite가 거른다)
  for (const id of PEDAL_IDS) pedals[id] = Math.min(PEDAL_MAX_LEVEL, Math.max(0, pedals[id]));
  const read: GameState = {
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
    fans: dec(s.fans, base.fans),
    tree: readUpgrades(s.tree),
    pedals,
    equipped: readKnown(s.equipped, isPedal),
    albumsReleased: num(s.albumsReleased, 0),
    album: {
      songs: num(albumRaw.songs, 0),
      pointsEarned: dec(albumRaw.pointsEarned, base.album.pointsEarned),
      genresUsed: readKnown(albumRaw.genresUsed, isGenre),
    },
    genre: genreOr(s.genre, 'rock'),
    nextGenre: genreOr(s.nextGenre, 'rock'),
    mastery: readCounts(GAME_GENRE_IDS, s.mastery),
    managers: Object.fromEntries(managerIds.map((id) => [id, bool(managersRaw[id], true)])) as Record<ManagerId, boolean>,
    autoComplete: { enabled: bool(autoRaw.enabled, false), minPoints: normalizeMinPoints(autoRaw.minPoints) },
    // 루퍼는 박자 기준점에 묶여 있으므로 늘 초깃값
    looper: initialLooper(),
    history: readHistory(s.history),
    endingSeen: bool(s.endingSeen, false),
  };
  // 손으로 고친·가져온 세이브 정리: 장착은 레벨 1 이상·열린 슬롯 수까지, 다음 곡 장르는 열린 것(아니면 지금 장르, 그것도 아니면 락)
  const state: GameState = {
    ...read,
    equipped: read.equipped.filter((id) => read.pedals[id] >= 1).slice(0, pedalSlots(read)),
    nextGenre: isGenreUnlocked(read, read.nextGenre) ? read.nextGenre : isGenreUnlocked(read, read.genre) ? read.genre : 'rock',
  };
  if (!isStateFinite(state)) throw new SaveError('세이브 숫자가 깨져 있습니다');
  return { state, savedAt: typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) ? raw.savedAt : null };
}
