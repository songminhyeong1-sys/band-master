/**
 * 장르 5개의 규칙 표: 해금 조건·곡 목표 배율·작곡 포인트 배율·강해지는 악기.
 * 숫자는 계획 4에서 확인형 시뮬레이터로 맞춘 값(결정 기록 46).
 */
import type { GenreId } from './genres';
import type { InstrumentId } from './instruments';

/** 게임 장르 = 음악 장르(다섯 장르 모두 음악이 있다) */
export type GameGenreId = GenreId;
export const GAME_GENRE_IDS: readonly GameGenreId[] = ['rock', 'blues', 'funk', 'metal', 'jazz'];

export interface GenreRule {
  id: GameGenreId;
  name: string;
  /** 없으면 처음부터 */
  unlock: { songs?: number; albums?: number };
  goalMult: number;
  pointMult: number;
  boosts: Partial<Record<InstrumentId, number>>;
  /** 화면 설명 한 줄 */
  feel: string;
}

export const GENRE_RULES: Record<GameGenreId, GenreRule> = {
  rock: { id: 'rock', name: '락', unlock: {}, goalMult: 1, pointMult: 1, boosts: {}, feel: '파워코드, 8비트' },
  blues: { id: 'blues', name: '블루스', unlock: { songs: 1 }, goalMult: 2, pointMult: 1.3, boosts: { lead: 3 }, feel: '12마디, 7th, 셔플' },
  funk: { id: 'funk', name: '펑크', unlock: { albums: 1 }, goalMult: 4, pointMult: 1.6, boosts: { bass: 3, rhythm: 3 }, feel: '16비트, 9th, 한 코드 그루브' },
  metal: { id: 'metal', name: '메탈', unlock: { albums: 2 }, goalMult: 8, pointMult: 2, boosts: { drums: 4, rhythm: 4 }, feel: '마이너·반음 진행, 팜뮤트 리프' },
  jazz: { id: 'jazz', name: '재즈', unlock: { albums: 3 }, goalMult: 16, pointMult: 2.5, boosts: { keys: 4, bass: 4 }, feel: 'ii–V–I, 텐션 코드, 스윙, 워킹베이스' },
};
