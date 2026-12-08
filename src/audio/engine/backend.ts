/**
 * 소리 백엔드 공통 인터페이스. 스케줄러가 만든 음을 받아 실제로 소리를 낸다
 * (WebAudio 신스 또는 SF2 워크릿).
 */
import type { GenreDef } from '../../content/genres';
import type { ScheduledNote } from './scheduler';

export interface Backend {
  readonly kind: 'synth' | 'gm';
  /** 장르가 바뀌거나 시작할 때: 파트별 프로그램·드럼 킷 */
  setGenre(genre: GenreDef, ctxTime: number): void;
  play(notes: readonly ScheduledNote[]): void;
  /** 남은 예약과 울리는 음 끄기 */
  stopAll(): void;
}
