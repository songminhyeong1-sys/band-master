/**
 * 장르 데이터(락·블루스·펑크·메탈·재즈): 템포·스윙·키·코드 진행·곡 형식·악기 프로그램.
 * 숫자는 초기값이다. 진행은 로마 숫자(src/music/chord.ts).
 */
import { hashSeed, mulberry32 } from '../core/rng';
import { pcOf } from '../music/pitch';
import type { ScaleId } from '../music/scale';
import type { InstrumentId } from './instruments';

export type GenreId = 'rock' | 'blues' | 'funk' | 'metal' | 'jazz';
export type Tier = 0 | 1 | 3 | 6;

export interface ProgressionDef {
  id: string;
  /** 장르 숙련도(그 장르로 완성한 곡 수)가 이 값 이상이면 나온다 */
  tier: Tier;
  /** 마디마다 로마 숫자 1~2개(2개면 앞 2박·뒤 2박) */
  bars: readonly (readonly string[])[];
}

export type SectionKind = 'verse' | 'chorus' | 'break';
export interface SectionDef {
  kind: SectionKind;
  bars: number;
}
export type DrumKit = 'standard' | 'jazz' | 'brush';

export interface GenreDef {
  id: GenreId;
  name: string;
  bpm: readonly [number, number];
  /** 0 = 스트레이트, 1/3 = 셋잇단 셔플(뒤 8분음표를 셋잇단 셋째 자리로) */
  swing: number;
  keys: readonly string[];
  progressions: readonly ProgressionDef[];
  form: readonly SectionDef[];
  /** 진행 첫 코드가 장조일 때 리드 스케일 */
  leadScale: ScaleId;
  /** 진행 첫 코드가 단조(소문자)일 때 */
  leadScaleMinor: ScaleId;
  kit: DrumKit;
  /** 파트별 GM 프로그램(드럼 제외) */
  programs: Record<Exclude<InstrumentId, 'drums'>, number>;
  /** 장르 간 체감 음량 맞춤(마스터 앞 곱) */
  gain: number;
}

/** 한 마디에 코드 하나씩인 진행을 만든다 */
const one = (...numerals: string[]): (readonly string[])[] => numerals.map((n) => [n]);

/** 락·메탈이 같이 쓰는 형식 */
const ROCK_FORM: readonly SectionDef[] = [
  { kind: 'verse', bars: 8 },
  { kind: 'chorus', bars: 8 },
  { kind: 'verse', bars: 8 },
  { kind: 'chorus', bars: 8 },
  { kind: 'break', bars: 4 },
];

export const GENRES: Record<GenreId, GenreDef> = {
  rock: {
    id: 'rock',
    name: '락',
    bpm: [90, 120],
    swing: 0,
    keys: ['E', 'A', 'D', 'G', 'C'],
    progressions: [
      { id: 'rock-145', tier: 0, bars: one('I', 'IV', 'V', 'IV') },
      { id: 'rock-pop', tier: 0, bars: one('I', 'V', 'vi', 'IV') },
      { id: 'rock-mixo', tier: 1, bars: one('I', 'bVII', 'IV', 'I') },
      { id: 'rock-minor-pop', tier: 1, bars: one('vi', 'IV', 'I', 'V') },
      { id: 'rock-aeolian', tier: 3, bars: one('I', 'bVI', 'bVII', 'I') },
      { id: 'rock-climb', tier: 3, bars: one('I', 'iii', 'IV', 'V') },
      { id: 'rock-minor', tier: 6, bars: one('i', 'bVI', 'bIII', 'bVII') },
      { id: 'rock-borrowed', tier: 6, bars: one('I', 'IV', 'iv', 'I') },
    ],
    form: ROCK_FORM,
    leadScale: 'majorPent',
    leadScaleMinor: 'minorPent',
    kit: 'standard',
    programs: { bass: 33, rhythm: 29, keys: 16, lead: 29 },
    gain: 1,
  },
  blues: {
    id: 'blues',
    name: '블루스',
    bpm: [70, 100],
    swing: 1 / 3,
    keys: ['A', 'E', 'G', 'C', 'F'],
    progressions: [
      {
        id: 'blues-basic',
        tier: 0,
        bars: one('I7', 'I7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'I7', 'V7', 'IV7', 'I7', 'V7'),
      },
      {
        id: 'blues-quick',
        tier: 1,
        bars: one('I7', 'IV7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'I7', 'V7', 'IV7', 'I7', 'V7'),
      },
      {
        id: 'blues-turn',
        tier: 3,
        bars: [
          ['I7'], ['IV7'], ['I7'], ['I7'],
          ['IV7'], ['IV7'], ['I7'], ['VI7'],
          ['ii7'], ['V7'], ['I7', 'VI7'], ['ii7', 'V7'],
        ],
      },
      {
        id: 'blues-jazz',
        tier: 6,
        bars: [
          ['I7'], ['IV7'], ['I7'], ['v7', 'I7'],
          ['IV7'], ['#iv°7'], ['I7'], ['VI7'],
          ['ii7'], ['V7'], ['I7', 'VI7'], ['ii7', 'V7'],
        ],
      },
    ],
    form: [
      { kind: 'verse', bars: 12 },
      { kind: 'chorus', bars: 12 },
      { kind: 'verse', bars: 12 },
      { kind: 'chorus', bars: 12 },
    ],
    leadScale: 'minorPent',
    leadScaleMinor: 'minorPent',
    kit: 'standard',
    programs: { bass: 33, rhythm: 27, keys: 0, lead: 29 },
    gain: 1,
  },
  funk: {
    id: 'funk',
    name: '펑크',
    bpm: [95, 115],
    swing: 0,
    keys: ['E', 'A', 'D', 'G', 'C'],
    progressions: [
      { id: 'funk-minor-vamp', tier: 0, bars: one('i7', 'i7', 'i7', 'i7') },
      { id: 'funk-dom-vamp', tier: 0, bars: one('I9', 'I9', 'I9', 'I9') },
      { id: 'funk-dorian', tier: 1, bars: one('i7', 'IV9', 'i7', 'IV9') },
      { id: 'funk-two', tier: 1, bars: one('I9', 'I9', 'IV9', 'IV9') },
      { id: 'funk-move', tier: 3, bars: one('i7', 'i7', 'bVII9', 'IV9') },
      { id: 'funk-mixo', tier: 3, bars: one('I9', 'bVII9', 'I9', 'bVII9') },
      { id: 'funk-ext', tier: 6, bars: one('i9', 'IV9', 'i9', 'bVII9') },
      { id: 'funk-turn', tier: 6, bars: one('I9', 'IV9', 'bVII9', 'IV9') },
    ],
    form: [
      { kind: 'verse', bars: 8 },
      { kind: 'chorus', bars: 8 },
      { kind: 'verse', bars: 8 },
      { kind: 'chorus', bars: 8 },
      { kind: 'break', bars: 4 },
    ],
    leadScale: 'mixolydian',
    leadScaleMinor: 'dorian',
    kit: 'standard',
    programs: { bass: 33, rhythm: 27, keys: 4, lead: 27 },
    gain: 1,
  },
  metal: {
    id: 'metal',
    name: '메탈',
    bpm: [110, 140],
    swing: 0,
    keys: ['E', 'D', 'A', 'B', 'C'],
    progressions: [
      { id: 'metal-aeolian', tier: 0, bars: one('i', 'bVI', 'bVII', 'i') },
      { id: 'metal-gallop', tier: 0, bars: one('i', 'i', 'bVI', 'bVII') },
      { id: 'metal-phrygian', tier: 1, bars: one('i', 'bII', 'i', 'bII') },
      { id: 'metal-descend', tier: 1, bars: one('i', 'bVII', 'bVI', 'V') },
      { id: 'metal-chromatic', tier: 3, bars: one('i', 'bII', 'bIII', 'bII') },
      { id: 'metal-power', tier: 3, bars: one('i', 'bIII', 'bVII', 'bVI') },
      { id: 'metal-harmonic', tier: 6, bars: one('i', 'bVI', 'iv', 'V') },
      { id: 'metal-dim', tier: 6, bars: one('i', 'ii°', 'bVI', 'V') },
    ],
    form: ROCK_FORM,
    leadScale: 'minor',
    leadScaleMinor: 'minor',
    kit: 'standard',
    programs: { bass: 34, rhythm: 30, keys: 89, lead: 30 },
    gain: 0.85,
  },
  jazz: {
    id: 'jazz',
    name: '재즈',
    bpm: [100, 140],
    swing: 1 / 3,
    keys: ['C', 'F', 'Bb', 'Eb', 'G'],
    progressions: [
      { id: 'jazz-251', tier: 0, bars: one('ii7', 'V7', 'Imaj7', 'Imaj7') },
      { id: 'jazz-1625', tier: 0, bars: one('Imaj7', 'vi7', 'ii7', 'V7') },
      { id: 'jazz-minor', tier: 1, bars: one('i7', 'i7', 'iiø7', 'V7') },
      { id: 'jazz-turn', tier: 1, bars: one('ii7', 'V7', 'Imaj7', 'VI7') },
      { id: 'jazz-rhythm', tier: 3, bars: one('Imaj7', 'VI7', 'ii7', 'V7', 'iii7', 'VI7', 'ii7', 'V7') },
      { id: 'jazz-dim', tier: 3, bars: one('Imaj7', '#i°7', 'ii7', 'V7') },
      {
        id: 'jazz-blues',
        tier: 6,
        bars: [
          ['I7'], ['IV7'], ['I7'], ['v7', 'I7'],
          ['IV7'], ['#iv°7'], ['I7'], ['VI7'],
          ['ii7'], ['V7'], ['I7', 'VI7'], ['ii7', 'V7'],
        ],
      },
      { id: 'jazz-backdoor', tier: 6, bars: one('Imaj7', 'IV7', 'iv7', 'bVII7') },
    ],
    form: [
      { kind: 'verse', bars: 12 },
      { kind: 'chorus', bars: 12 },
      { kind: 'verse', bars: 12 },
      { kind: 'chorus', bars: 12 },
    ],
    leadScale: 'major',
    leadScaleMinor: 'dorian',
    kit: 'jazz',
    programs: { bass: 32, rhythm: 27, keys: 0, lead: 4 },
    gain: 1,
  },
};

export const GENRE_IDS: readonly GenreId[] = ['rock', 'blues', 'funk', 'metal', 'jazz'];

export interface SongMusic {
  genre: GenreId;
  keyPc: number;
  progression: ProgressionDef;
}

/** 곡 번호·장르·숙련도 → 키·진행(결정적). 키를 먼저, 그다음 진행을 고른다 */
export function songMusic(index: number, genre: GenreId, mastery: number): SongMusic {
  const def = GENRES[genre];
  const rng = mulberry32(hashSeed('song', index, genre));
  const keyPc = pcOf(def.keys[Math.floor(rng() * def.keys.length)]);
  const candidates = def.progressions.filter((p) => p.tier <= Math.max(0, mastery));
  const progression = candidates[Math.floor(rng() * candidates.length)];
  return { genre, keyPc, progression };
}
