import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AudioController } from './audio/controller';
import { App } from './ui/App';
import { AudioProvider } from './ui/AudioContext';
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
const audio = new AudioController(game, {
  createContext: () => new AudioContext(),
  storage: openStorage(() => window.localStorage),
});
import.meta.hot?.dispose(() => {
  game.stop();
  audio.dispose();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProvider game={game}>
      <AudioProvider value={audio}>
        <App />
      </AudioProvider>
    </GameProvider>
  </StrictMode>,
);
