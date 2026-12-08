/**
 * 시간 흐름: dtSec초 동안 악기가 만든 음표를 더한 뒤 자동화(매니저 → 자동 업그레이드 → 자동 곡 완성)를 돌린다.
 * 자동 곡 완성이 일어나면 새 곡에서 매니저를 한 번 더 돌린다.
 * 자동 곡 완성은 nowWall(벽시계 ms)이 있을 때만 한다.
 * 경과가 0 이하·NaN·무한대이면(PC 시계 되돌림 등) 무시하고, 결과가 깨지면 이전 상태를 돌려준다.
 */
import { runAutoComplete, runAutoUpgrades, runManagers } from './automation';
import { totalRate } from './production';
import { addNotes, isStateFinite, type GameState } from './state';

export function tick(s: GameState, dtSec: number, nowWall?: number): GameState {
  if (!Number.isFinite(dtSec) || dtSec <= 0) return s;
  let next = addNotes({ ...s, playTimeSec: s.playTimeSec + dtSec }, totalRate(s).mul(dtSec));
  if (!isStateFinite(next)) return s;
  next = runAutoUpgrades(runManagers(next));
  if (nowWall !== undefined) {
    const done = runAutoComplete(next, nowWall);
    // 곡이 바뀌었으면 악기가 비었으므로 시작 음표로 매니저가 바로 산다(다음 tick이 빈손으로 돌지 않게)
    next = done !== next ? runManagers(done) : done;
  }
  return isStateFinite(next) ? next : s;
}
