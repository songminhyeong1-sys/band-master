/** React에서 Game을 읽는 통로. useGame()은 스냅숏이 바뀔 때마다 다시 그린다 */
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { Game, Snapshot } from './game';

const GameCtx = createContext<Game | null>(null);

export function GameProvider({ game, children }: { game: Game; children: ReactNode }) {
  return <GameCtx.Provider value={game}>{children}</GameCtx.Provider>;
}

export function useGame(): { game: Game; snap: Snapshot } {
  const game = useContext(GameCtx);
  if (!game) throw new Error('useGame은 GameProvider 안에서만 쓴다');
  const snap = useSyncExternalStore(game.subscribe, game.getSnapshot);
  return { game, snap };
}
