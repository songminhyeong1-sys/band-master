import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FIRST_SONG_GOAL } from '../content/songs';
import { memoryStorage } from '../test/memoryStorage';
import { App } from './App';
import { Game } from './game';
import { GameProvider } from './GameContext';

function setup() {
  const game = new Game({ perfNow: () => 1000, wallNow: () => 1_700_000_000_000, storage: memoryStorage() });
  render(
    <GameProvider game={game}>
      <App />
    </GameProvider>,
  );
  return { game, user: userEvent.setup() };
}

describe('App', () => {
  it('박자에 맞춰 패드를 누르면 음표 2', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: '박자 패드' }));
    expect(screen.getByLabelText('음표')).toHaveTextContent('2');
  });

  it('드럼을 산다', async () => {
    const { game, user } = setup();
    act(() => game.dispatch({ type: 'devAddNotes', amount: 15 }));
    await user.click(screen.getByRole('button', { name: '드럼 구매' }));
    expect(screen.getByLabelText('드럼 보유')).toHaveTextContent('1');
  });

  it('곡을 완성하면 작곡 포인트가 보인다', async () => {
    const { game, user } = setup();
    expect(screen.queryByLabelText('작곡 포인트')).toBeNull();
    act(() => game.dispatch({ type: 'devAddNotes', amount: FIRST_SONG_GOAL }));
    await user.click(screen.getByRole('button', { name: /곡 완성/ }));
    expect(screen.getByLabelText('작곡 포인트')).toHaveTextContent('1');
  });

  it('설정 탭에서 세이브 코드를 만든다', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('tab', { name: '설정' }));
    await user.click(screen.getByRole('button', { name: '세이브 코드 만들기' }));
    expect((screen.getByLabelText('내 세이브 코드') as HTMLTextAreaElement).value.startsWith('BM1.')).toBe(true);
  });

  it('잘못된 코드를 불러오면 안내', async () => {
    const { user } = setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByRole('tab', { name: '설정' }));
    await user.type(screen.getByLabelText('세이브 코드 붙여넣기'), 'hello');
    await user.click(screen.getByRole('button', { name: '불러오기' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Band Master 세이브 코드가 아닙니다');
  });
});
