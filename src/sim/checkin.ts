/**
 * "틈틈이 확인형" 가상 플레이어(설계서 5.2). 실제 게임 로직(src/core, src/save)만 쓴다.
 * 하루 5번(9·12·15·18·21시) 10분씩 접속, 첫날 첫 접속만 120분. 접속 사이는 applyOffline(한도는 게임 규칙대로).
 * 접속 중 1초마다: 박마다 패드(정박률 0.7, bot.ts와 같은 방식) → tick → 루퍼 → bestChoice로 살 수 있는 만큼 산다.
 * 접속 시작·끝, 그리고 접속 중 곡 완성·앨범 발매가 될 때마다 "정리"(트리·페달·곡 완성·앨범 발매·자동화 켜기)를 한다.
 */
import { GENRE_RULES, type GameGenreId } from '../content/genreRules';
import { PEDAL_IDS, PEDAL_MAX_LEVEL, pedalCost, type PedalId } from '../content/pedals';
import { TREE } from '../content/tree';
import { albumFans, canReleaseAlbum, releaseAlbum } from '../core/album';
import { beatMs } from '../core/beat';
import { looperGain, recordTap, rollLooper } from '../core/looper';
import { buyPedal, equipPedal, unequipPedal } from '../core/pedals';
import { mulberry32 } from '../core/rng';
import { canCompleteSong, completeSong } from '../core/song';
import { addNotes, initialState, type GameState } from '../core/state';
import { tap, tapMultiplier } from '../core/tap';
import { tick } from '../core/tick';
import { buyNode, canBuyNode } from '../core/tree';
import { isUnlocked, pedalSlots, unlockedGenres } from '../core/unlocks';
import { applyOffline } from '../save/offline';
import { apply, bestChoice, costOf } from './bot';

export interface CheckinOptions {
  days: number;
  seed: number;
  /** 접속 시각(시) */
  sessionsPerDay?: readonly number[];
  sessionMin?: number;
  /** 첫날 첫 접속 길이(분) */
  firstSessionMin?: number;
}

export interface CheckinResult {
  firstSongSec: number | null;
  /** 앨범마다 발매한 시각(초, 첫 접속 시작부터) */
  albumSec: number[];
  /** 앨범 5 발매 시각 */
  endingSec: number | null;
  state: GameState;
  log: string[];
}

export const SESSIONS_PER_DAY: readonly number[] = [9, 12, 15, 18, 21];
export const SESSION_MIN = 10;
export const FIRST_SESSION_MIN = 120;
const ON_BEAT_RATE = 0.7;
const ENDING_ALBUMS = 5;
const DAY_SEC = 86400;
/** 곡 기록용 벽시계 기준(결과가 늘 같게 고정) */
const WALL0 = Date.UTC(2027, 0, 4, 9, 0, 0);
const PEDAL_PRIORITY: readonly PedalId[] = ['overdrive', 'chorus', 'compressor', 'delay', 'reverb'];

const wall = (t: number) => WALL0 + t * 1000;

/** 다음 곡 장르: 이번 앨범에서 아직 안 쓴(지금 곡 포함) 열린 장르 중 goalMult가 가장 작은 것, 다 썼으면 pointMult/√goalMult가 가장 큰 것 */
export function chooseGenre(s: GameState): GameGenreId {
  // 다음 곡은 지금 곡을 완성한 뒤에 시작하므로 그때 열려 있을 장르에서 고른다
  const open = unlockedGenres({ ...s, songsCompleted: s.songsCompleted + 1 });
  const used = new Set<GameGenreId>([...s.album.genresUsed, s.genre]);
  const fresh = open.filter((g) => !used.has(g));
  if (fresh.length > 0) return fresh.reduce((a, b) => (GENRE_RULES[b].goalMult < GENRE_RULES[a].goalMult ? b : a));
  const eff = (g: GameGenreId) => GENRE_RULES[g].pointMult / Math.sqrt(GENRE_RULES[g].goalMult);
  return open.reduce((a, b) => (eff(b) > eff(a) ? b : a));
}

function buyTree(s: GameState): GameState {
  for (;;) {
    const n = TREE.filter((x) => canBuyNode(s, x.id)).sort((a, b) => a.cost - b.cost)[0];
    if (!n) return s;
    s = buyNode(s, n.id);
  }
}

/** 페달: 열린 슬롯에 들어가는 것(장착 우선순위 앞에서부터 슬롯 수만큼)만, 그중 가장 싼 다음 레벨부터 팬이 허락하는 만큼 올리고 장착 */
function buyPedals(s: GameState): GameState {
  const want = PEDAL_PRIORITY.slice(0, pedalSlots(s));
  if (want.length === 0) return s;
  for (;;) {
    let best: PedalId | null = null;
    for (const id of want) {
      if (s.pedals[id] >= PEDAL_MAX_LEVEL) continue;
      if (best === null || pedalCost(id, s.pedals[id]) < pedalCost(best, s.pedals[best])) best = id;
    }
    if (best === null || s.fans.lt(pedalCost(best, s.pedals[best]))) break;
    s = buyPedal(s, best);
  }
  for (const id of PEDAL_IDS) if (!want.includes(id)) s = unequipPedal(s, id);
  for (const id of want) s = equipPedal(s, id);
  return s;
}

interface Run {
  s: GameState;
  albumSec: number[];
  log: string[];
  /** 기록에 남긴 완성 곡 수 */
  songsLogged: number;
}

/** 새로 완성된 곡(자동 완성 포함)을 기록에 남긴다 */
function logSongs(r: Run, s: GameState): void {
  const fresh = s.songsCompleted - r.songsLogged;
  s.history.slice(-fresh).forEach((h, i) => {
    if (fresh > 0) r.log.push(`곡 ${r.songsLogged + i + 1}(${h.genre}, ${h.points}점): ${((h.completedAt - WALL0) / 1000 / DAY_SEC).toFixed(2)}일`);
  });
  r.songsLogged = s.songsCompleted;
}

/** 정리: 트리 → 페달 → (곡 완성 → 트리)* → 앨범 발매 → 트리·페달 → 자동화 켜기 → 다음 곡 장르 */
function tidy(r: Run, t: number): void {
  let s = buyPedals(buyTree(r.s));
  for (;;) {
    if (canCompleteSong(s)) {
      s = buyTree(completeSong({ ...s, nextGenre: chooseGenre(s) }, wall(t)));
    } else if (canReleaseAlbum(s)) {
      logSongs(r, s);
      const fans = albumFans(s);
      const tree = `${s.tree.length}/${TREE.length}(${s.tree.join('·')})`;
      const points = s.album.pointsEarned.toNumber();
      s = buyPedals(buyTree(releaseAlbum(s, wall(t))));
      r.albumSec.push(t);
      const lv = PEDAL_IDS.map((id) => `${id} ${s.pedals[id]}`).join(', ');
      r.log.push(`앨범 ${s.albumsReleased}: ${(t / DAY_SEC).toFixed(2)}일, 포인트 ${points}, 트리 ${tree}, 팬 +${fans.toString()} (페달 ${lv}; 장착 ${s.equipped.join('·')})`);
    } else break;
  }
  if (isUnlocked(s, 'autoComplete')) s = { ...s, autoComplete: { enabled: true, minPoints: 1 } };
  s = { ...s, managers: { managerRhythm: true, managerHarmony: true, managerLead: true, autoUpgrades: true } };
  r.s = { ...s, nextGenre: chooseGenre(s) };
  logSongs(r, r.s);
}

/** 정박 4번을 녹음해 loop로 올린다 */
function recordLoop(s: GameState): GameState {
  for (let i = 0; i < 4; i++) s = recordTap(s, i, tapMultiplier(i + 1));
  return rollLooper(s, 1);
}

export function runCheckin(opt: CheckinOptions): CheckinResult {
  const hours = opt.sessionsPerDay ?? SESSIONS_PER_DAY;
  const sessionSec = (opt.sessionMin ?? SESSION_MIN) * 60;
  const firstSec = (opt.firstSessionMin ?? FIRST_SESSION_MIN) * 60;
  const rand = mulberry32(opt.seed);
  const r: Run = { s: initialState(), albumSec: [], log: [], songsLogged: 0 };
  let firstSongSec: number | null = null;
  let t = 0;
  const noteFirstSong = () => {
    if (firstSongSec === null && (canCompleteSong(r.s) || r.s.songsCompleted > 0)) {
      firstSongSec = t;
      r.log.push(`첫 곡: ${(t / 60).toFixed(1)}분`);
    }
  };
  outer: for (let d = 0; d < opt.days; d++) {
    for (let i = 0; i < hours.length; i++) {
      const start = d * DAY_SEC + (hours[i] - hours[0]) * 3600;
      const len = d === 0 && i === 0 ? firstSec : sessionSec;
      if (start > t) {
        r.s = applyOffline(r.s, start - t, wall(start)).state;
        t = start;
      }
      logSongs(r, r.s);
      noteFirstSong();
      tidy(r, t);
      for (let k = 0; k < len; k++) {
        let s = r.s;
        const b = beatMs(s.song.bpm);
        for (let j = Math.ceil((t * 1000) / b); j * b < (t + 1) * 1000; j++) {
          const hit = rand() < ON_BEAT_RATE;
          s = tap(s, j * b + (hit ? 0 : b * 0.4), 0).state;
        }
        s = tick(s, 1, wall(t + 1));
        if (isUnlocked(s, 'looper')) {
          if (s.looper.loop.length === 0) s = recordLoop(s);
          s = addNotes(s, looperGain(s, 1));
        }
        for (let c = bestChoice(s, ON_BEAT_RATE); c && s.notes.gte(costOf(s, c)); c = bestChoice(s, ON_BEAT_RATE)) {
          const next = apply(s, c);
          if (next === s) break;
          s = next;
        }
        r.s = s;
        t += 1;
        noteFirstSong();
        if (canCompleteSong(s) || canReleaseAlbum(s)) tidy(r, t);
        if (r.albumSec.length >= ENDING_ALBUMS) break outer;
      }
      tidy(r, t);
      if (r.albumSec.length >= ENDING_ALBUMS) break outer;
    }
  }
  return { firstSongSec, albumSec: r.albumSec, endingSec: r.albumSec[ENDING_ALBUMS - 1] ?? null, state: r.s, log: r.log };
}
