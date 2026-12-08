/**
 * 게임 상태 타입과 초기 상태. 상태는 바꾸지 않고 늘 새 객체를 만든다.
 */
import { INSTRUMENT_IDS, type InstrumentId } from '../content/instruments';
import { songBpm } from '../content/songs';
import { GAME_GENRE_IDS, type GameGenreId } from '../content/genreRules';
import { PEDAL_IDS, type PedalId } from '../content/pedals';
import { D, isFiniteD, type Decimal } from './num';

export type Owned = Record<InstrumentId, number>;

/** 패드 판정용 기억. 박자 기준점이 세션마다 바뀌므로 불러올 때 초기화한다 */
export interface PadState {
  combo: number;
  /** 마지막으로 센 클릭의 가장 가까운 박 번호 */
  lastTapBeat: number;
  /** 마지막으로 정박을 인정한 박 번호 */
  lastOnBeat: number;
}

export interface SongState {
  index: number;
  bpm: number;
  /** 마디당 박 수(v1은 늘 4) */
  meter: number;
}

export interface AlbumProgress {
  /** 이번 앨범 기간에 완성한 곡 수 */
  songs: number;
  /** 이번 앨범 기간 받은 작곡 포인트 합 */
  pointsEarned: Decimal;
  /** 이번 앨범에 쓴 장르(중복 없음) */
  genresUsed: readonly GameGenreId[];
}

/** 완성한 곡 기록 한 건 */
export interface SongRecord {
  index: number;
  genre: GameGenreId;
  keyPc: number;
  progressionId: string;
  bpm: number;
  meter: number;
  points: number;
  /** 벽시계 ms */
  completedAt: number;
}

export interface LooperState {
  /** 지금 녹음 중인 마디 번호(없으면 NEVER) */
  bar: number;
  /** 그 마디에서 센 클릭의 배율들 */
  taking: readonly number[];
  /** 반복 중인 녹음(배율들) */
  loop: readonly number[];
}

export type ManagerId = 'managerRhythm' | 'managerHarmony' | 'managerLead' | 'autoUpgrades';

export interface GameState {
  notes: Decimal;
  /** 이번 곡에서 번 음표(곡 완성 조건) */
  songEarned: Decimal;
  /** 지금까지 번 음표(통계) */
  totalEarned: Decimal;
  owned: Owned;
  upgrades: readonly string[];
  compositionPoints: Decimal;
  /** 누적 완성 곡 수 */
  songsCompleted: number;
  song: SongState;
  pad: PadState;
  /** 게임 안에서 흐른 시간(초, 오프라인 포함) */
  playTimeSec: number;
  fans: Decimal;
  /** 산 작곡 트리 노드 id */
  tree: readonly string[];
  /** 페달 레벨 */
  pedals: Record<PedalId, number>;
  /** 장착한 페달(슬롯 수까지) */
  equipped: readonly PedalId[];
  albumsReleased: number;
  album: AlbumProgress;
  /** 지금 곡의 장르 */
  genre: GameGenreId;
  /** 다음 곡 장르(선곡 탭에서 고름) */
  nextGenre: GameGenreId;
  /** 장르별 완성 곡 수 */
  mastery: Record<GameGenreId, number>;
  /** 켜짐(해금은 따로) */
  managers: Record<ManagerId, boolean>;
  autoComplete: { enabled: boolean; minPoints: number };
  looper: LooperState;
  history: readonly SongRecord[];
  endingSeen: boolean;
}

export const NEVER = Number.MIN_SAFE_INTEGER;

export function initialPad(): PadState {
  return { combo: 0, lastTapBeat: NEVER, lastOnBeat: NEVER };
}

export function emptyOwned(): Owned {
  return Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, 0])) as Owned;
}

export function emptyPedals(): Record<PedalId, number> {
  return Object.fromEntries(PEDAL_IDS.map((id) => [id, 0])) as Record<PedalId, number>;
}

export function emptyMastery(): Record<GameGenreId, number> {
  return Object.fromEntries(GAME_GENRE_IDS.map((id) => [id, 0])) as Record<GameGenreId, number>;
}

export function initialLooper(): LooperState {
  return { bar: NEVER, taking: [], loop: [] };
}

export function initialState(): GameState {
  return {
    notes: D(0),
    songEarned: D(0),
    totalEarned: D(0),
    owned: emptyOwned(),
    upgrades: [],
    compositionPoints: D(0),
    songsCompleted: 0,
    song: { index: 0, bpm: songBpm(0, 'rock'), meter: 4 },
    pad: initialPad(),
    playTimeSec: 0,
    fans: D(0),
    tree: [],
    pedals: emptyPedals(),
    equipped: [],
    albumsReleased: 0,
    album: { songs: 0, pointsEarned: D(0), genresUsed: [] },
    genre: 'rock',
    nextGenre: 'rock',
    mastery: emptyMastery(),
    managers: { managerRhythm: true, managerHarmony: true, managerLead: true, autoUpgrades: true },
    autoComplete: { enabled: false, minPoints: 1 },
    looper: initialLooper(),
    history: [],
    endingSeen: false,
  };
}

/** 자동 곡 완성 최소 포인트 정규화: 1 이상 정수. 숫자가 아니거나 유한하지 않으면 fallback(이전 값) */
export function normalizeMinPoints(v: unknown, fallback = 1): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(1, Math.floor(v));
}

/** 번 음표를 음표·이번 곡·전체 누적에 더한다 */
export function addNotes(s: GameState, amount: Decimal): GameState {
  return {
    ...s,
    notes: s.notes.add(amount),
    songEarned: s.songEarned.add(amount),
    totalEarned: s.totalEarned.add(amount),
  };
}

/** NaN·무한대·음수가 없는지(저장 전, 불러온 뒤 검사) */
export function isStateFinite(s: GameState): boolean {
  const decs = [s.notes, s.songEarned, s.totalEarned, s.compositionPoints, s.fans, s.album.pointsEarned];
  if (!decs.every((d) => isFiniteD(d) && d.gte(0))) return false;
  const isCount = (n: number) => Number.isInteger(n) && n >= 0;
  if (!INSTRUMENT_IDS.every((id) => isCount(s.owned[id]))) return false;
  if (!isCount(s.albumsReleased) || !isCount(s.album.songs)) return false;
  if (!GAME_GENRE_IDS.every((id) => isCount(s.mastery[id]))) return false;
  if (!PEDAL_IDS.every((id) => isCount(s.pedals[id]))) return false;
  if (!Number.isInteger(s.autoComplete.minPoints) || s.autoComplete.minPoints < 1) return false;
  if (!isCount(s.songsCompleted) || !isCount(s.song.index)) return false;
  return Number.isFinite(s.playTimeSec) && s.playTimeSec >= 0 && Number.isFinite(s.song.bpm) && s.song.bpm > 0 && Number.isInteger(s.song.meter) && s.song.meter >= 1;
}
