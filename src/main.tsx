import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { openStorage } from './save/storage';
import { Game } from './ui/game';
import { GameProvider } from './ui/GameContext';
import './styles.css';

const game = new Game({
  perfNow: () => performance.now(),
  wallNow: () => Date.now(),
  storage: openStorage(() => window.localStorage),
});
game.start();
import.meta.hot?.dispose(() => game.stop());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProvider game={game}>
      <App />
    </GameProvider>
  </StrictMode>,
);
