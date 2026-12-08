/**
 * 게임 상태 타입과 초기 상태. 상태는 바꾸지 않고 늘 새 객체를 만든다.
 */
import { INSTRUMENT_IDS, type InstrumentId } from '../content/instruments';
import { songBpm } from '../content/songs';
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
}

const NEVER = Number.MIN_SAFE_INTEGER;

export function initialPad(): PadState {
  return { combo: 0, lastTapBeat: NEVER, lastOnBeat: NEVER };
}

export function emptyOwned(): Owned {
  return Object.fromEntries(INSTRUMENT_IDS.map((id) => [id, 0])) as Owned;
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
    song: { index: 0, bpm: songBpm(0), meter: 4 },
    pad: initialPad(),
    playTimeSec: 0,
  };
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
  const decs = [s.notes, s.songEarned, s.totalEarned, s.compositionPoints];
  if (!decs.every((d) => isFiniteD(d) && d.gte(0))) return false;
  const isCount = (n: number) => Number.isInteger(n) && n >= 0;
  if (!INSTRUMENT_IDS.every((id) => isCount(s.owned[id]))) return false;
  if (!isCount(s.songsCompleted) || !isCount(s.song.index)) return false;
  return Number.isFinite(s.playTimeSec) && s.playTimeSec >= 0 && Number.isFinite(s.song.bpm) && s.song.bpm > 0 && Number.isInteger(s.song.meter) && s.song.meter >= 1;
}
