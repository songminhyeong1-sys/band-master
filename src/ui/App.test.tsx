import { act, cleanup, render, screen, within } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FIRST_SONG_GOAL } from '../content/songs';
import { exportCode } from '../save/code';
import { SAVE_VERSION } from '../save/serialize';
import { BACKUP_KEY, SAVE_KEY, saveGame } from '../save/storage';
import { D } from '../core/num';
import { songGoal } from '../core/song';
import { initialState, type GameState } from '../core/state';
import { memoryStorage } from '../test/memoryStorage';
import { App } from './App';
import type { AudioSnapshot } from '../audio/controller';
import { AudioProvider } from './AudioContext';
import { Game } from './game';
import { GameProvider } from './GameContext';

function setup(storage: Storage = memoryStorage()) {
  const game = new Game({ perfNow: () => 1000, wallNow: () => 1_700_000_000_000, storage });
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

  it('드럼 ×10·최대 구매', async () => {
    const { game, user } = setup();
    act(() => game.dispatch({ type: 'devAddNotes', amount: 53 })); // 15 + 18 + 20
    expect(screen.getByRole('button', { name: '드럼 10대 구매' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '드럼 최대 구매' })).toHaveTextContent('최대 3');
    await user.click(screen.getByRole('button', { name: '드럼 최대 구매' }));
    expect(screen.getByLabelText('드럼 보유')).toHaveTextContent('3');
    act(() => game.dispatch({ type: 'devAddNotes', amount: 1e4 }));
    await user.click(screen.getByRole('button', { name: '드럼 10대 구매' }));
    expect(screen.getByLabelText('드럼 보유')).toHaveTextContent('13');
  });

  it('전체 구매: 싼 것부터 살 수 있는 만큼, 살 게 없으면 꺼짐', async () => {
    const { game, user } = setup();
    expect(screen.getByRole('button', { name: '전체 구매' })).toBeDisabled();
    act(() => game.dispatch({ type: 'devAddNotes', amount: 20 }));
    await user.click(screen.getByRole('button', { name: '전체 구매' }));
    expect(screen.getByLabelText('드럼 보유')).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: '전체 구매' })).toBeDisabled(); // 5 ♪ 남음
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

  it('Space는 한 번만 치고, 꾹 눌러 반복되는 키는 무시한다', () => {
    setup();
    const pad = screen.getByRole('button', { name: '박자 패드' });
    pad.focus();
    fireEvent.keyDown(pad, { key: ' ' });
    expect(screen.getByLabelText('음표')).toHaveTextContent('2');
    fireEvent.keyDown(pad, { key: ' ', repeat: true });
    expect(screen.getByLabelText('음표')).toHaveTextContent('2');
  });

  it('더 새 버전 세이브면 안내가 보인다', () => {
    const st = memoryStorage();
    st.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 0, state: {} }));
    setup(st);
    expect(screen.getByText(/더 새 버전 게임의 세이브가 있습니다/)).toBeInTheDocument();
  });

  it('저장소를 못 쓰면 안내가 보인다', () => {
    const st = memoryStorage();
    st.getItem = () => {
      throw new Error('SecurityError');
    };
    setup(st);
    expect(screen.getByText(/브라우저 저장소를 쓸 수 없어/)).toBeInTheDocument();
  });

  it('현재 저장이 깨지고 백업이 있으면 백업 안내가 보인다', () => {
    const st = memoryStorage();
    saveGame(st, initialState(), 1_700_000_000_000);
    st.setItem(BACKUP_KEY, st.getItem(SAVE_KEY)!);
    st.setItem(SAVE_KEY, '{깨짐');
    setup(st);
    expect(screen.getByText(/직전 백업을 불러왔습니다/)).toBeInTheDocument();
  });

  it('pointerdown 없이 온 클릭(detail 0)은 치고, 마우스 클릭(detail 1)은 중복으로 치지 않는다', () => {
    setup();
    const pad = screen.getByRole('button', { name: '박자 패드' });
    fireEvent.click(pad, { detail: 1 });
    expect(screen.getByLabelText('음표')).toHaveTextContent('0');
    fireEvent.click(pad, { detail: 0 });
    expect(screen.getByLabelText('음표')).toHaveTextContent('2');
  });

  it.each([
    ['Space', ' '],
    ['Enter', '{Enter}'],
  ])('키보드 %s 한 번은 정확히 1회만 센다', async (_name, keys) => {
    const { game, user } = setup();
    const spy = vi.spyOn(game, 'dispatch');
    screen.getByRole('button', { name: '박자 패드' }).focus();
    await user.keyboard(keys);
    expect(spy.mock.calls.filter(([a]) => a.type === 'tap')).toHaveLength(1);
  });

  it('세이브 경고를 닫는 것은 종류별: failed를 닫은 뒤 newer가 되면 다시 보인다', () => {
    const { game } = setup();
    act(() => game['set']({ saveIssue: 'failed' }));
    expect(screen.getByText(/진행을 저장하지 못했습니다/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    expect(screen.queryByText(/진행을 저장하지 못했습니다/)).toBeNull();
    act(() => game['set']({ saveIssue: 'newer' }));
    expect(screen.getByText(/더 새 버전 게임의 세이브가 있습니다/)).toBeInTheDocument();
  });
});

describe('App 소리 화면', () => {
  function fakeAudio(muted = false, extra: Partial<AudioSnapshot> = {}) {
    const snap: AudioSnapshot = { started: false, backendKind: 'none', settings: { volume: 0.6, muted }, gmFailed: false, audioFailed: false, ...extra };
    return {
      unlock: vi.fn(),
      setVolume: vi.fn(),
      setMuted: vi.fn(),
      setDevGenre: vi.fn(),
      subscribe: () => () => {},
      getSnapshot: () => snap,
    };
  }
  function setupAudio(audio: ReturnType<typeof fakeAudio>) {
    const game = new Game({ perfNow: () => 1000, wallNow: () => 1_700_000_000_000, storage: memoryStorage() });
    render(
      <GameProvider game={game}>
        <AudioProvider value={audio}>
          <App />
        </AudioProvider>
      </GameProvider>,
    );
    return userEvent.setup();
  }

  it('패드를 누르면 unlock을 부른다', async () => {
    const audio = fakeAudio();
    const user = setupAudio(audio);
    await user.click(screen.getByRole('button', { name: '박자 패드' }));
    expect(audio.unlock).toHaveBeenCalled();
  });

  it('손을 떼면(pointerup) unlock을 한 번 더 부른다', () => {
    const audio = fakeAudio();
    setupAudio(audio);
    fireEvent.pointerUp(screen.getByRole('button', { name: '박자 패드' }));
    expect(audio.unlock).toHaveBeenCalled();
  });

  it('설정: 실제 악기를 못 불러오면 신스 안내, 오디오 실패면 소리 불가 안내', async () => {
    const a = fakeAudio(false, { started: true, backendKind: 'synth', gmFailed: true });
    const user = setupAudio(a);
    await user.click(screen.getByRole('tab', { name: '설정' }));
    expect(screen.getByText(/가벼운 신스\(실제 악기를 불러오지 못함\)/)).toBeInTheDocument();
  });

  it('설정: audioFailed면 이 브라우저에서는 소리를 낼 수 없음', async () => {
    const a = fakeAudio(false, { audioFailed: true });
    const user = setupAudio(a);
    await user.click(screen.getByRole('tab', { name: '설정' }));
    expect(screen.getByText(/이 브라우저에서는 소리를 낼 수 없음/)).toBeInTheDocument();
  });

  it('설정의 음소거를 체크하면 setMuted(true)', async () => {
    const audio = fakeAudio();
    const user = setupAudio(audio);
    await user.click(screen.getByRole('tab', { name: '설정' }));
    await user.click(screen.getByLabelText('음소거'));
    expect(audio.setMuted).toHaveBeenCalledWith(true);
  });

  it('audio가 없으면 소리 버튼이 없다', () => {
    setup();
    expect(screen.queryByRole('button', { name: /소리/ })).toBeNull();
  });
});

describe('App 진행 화면', () => {
  it('곡 0이면 작곡·선곡·앨범 탭이 없다', () => {
    setup();
    expect(screen.queryByRole('tab', { name: '작곡' })).toBeNull();
    expect(screen.queryByRole('tab', { name: '선곡' })).toBeNull();
    expect(screen.queryByRole('tab', { name: '앨범' })).toBeNull();
  });

  it('곡 수 1이면 선곡 탭과 알림이 뜬다', () => {
    const { game } = setup();
    act(() => game.dispatch({ type: 'devAdd', what: 'songs', amount: 1 }));
    expect(screen.getByRole('tab', { name: '선곡' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '작곡' })).toBeInTheDocument();
    expect(screen.getByText(/선곡이 열렸습니다/)).toBeInTheDocument();
  });

  it('곡 1 알림은 새 탭 작곡·선곡을 함께 알리고, 탭 이름이 이미 든 알림(앨범 탭)은 덧붙이지 않는다', () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), songsCompleted: 9 }, 1_700_000_000_000);
    const { game } = setup();
    act(() => game.dispatch({ type: 'devAdd', what: 'songs', amount: 1 }));
    expect(screen.getByRole('status')).toHaveTextContent('(새 탭: 작곡·선곡)');
    cleanup();
    const { game: g2 } = setup(st);
    act(() => g2.dispatch({ type: 'devAdd', what: 'songs', amount: 1 }));
    expect(screen.getByRole('status')).toHaveTextContent('앨범 탭이 열렸습니다');
    expect(screen.getByRole('status')).not.toHaveTextContent('새 탭');
  });

  it('작곡 탭에서 노드를 사면 포인트가 준다', async () => {
    const { game, user } = setup();
    act(() => {
      game.dispatch({ type: 'devAdd', what: 'songs', amount: 1 });
      game.dispatch({ type: 'devAdd', what: 'cp', amount: 5 });
    });
    await user.click(screen.getByRole('tab', { name: '작곡' }));
    await user.click(screen.getByRole('button', { name: '첫 데모 구매' }));
    expect(screen.getByLabelText('작곡 포인트')).toHaveTextContent('4');
    expect(game.getSnapshot().state.tree).toContain('t-mult1');
  });

  it('선곡에서 블루스를 고르면 다음 곡 장르가 blues', async () => {
    const { game, user } = setup();
    act(() => game.dispatch({ type: 'devAdd', what: 'songs', amount: 1 }));
    await user.click(screen.getByRole('tab', { name: '선곡' }));
    await user.click(screen.getByRole('button', { name: '블루스 고르기' }));
    expect(game.getSnapshot().state.nextGenre).toBe('blues');
  });

  it('앨범 탭에서 발매를 확인하면 앨범이 늘어난다', async () => {
    const { game, user } = setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    act(() => game.dispatch({ type: 'devAdd', what: 'songs', amount: 10 }));
    await user.click(screen.getByRole('tab', { name: '앨범' }));
    await user.click(screen.getByRole('button', { name: /앨범 발매/ }));
    expect(game.getSnapshot().state.albumsReleased).toBe(1);
  });

  it('자리 비운 동안 완성한 곡이 있으면 알림에 곡 수를 붙인다', () => {
    const st = memoryStorage();
    const s0 = initialState();
    const s: GameState = { ...s0, songsCompleted: 10, albumsReleased: 1, autoComplete: { enabled: true, minPoints: 1 }, owned: { ...s0.owned, drums: 10 } };
    // 10분 전에 저장
    saveGame(st, { ...s, songEarned: songGoal(s).mul(4), notes: D(0) }, 1_700_000_000_000 - 600_000);
    setup(st);
    expect(screen.getByText(/자리 비운 동안/)).toHaveTextContent('· 곡 1개 완성');
  });

  it('자리 비운 동안 완성한 곡이 없으면 곡 수를 붙이지 않는다', () => {
    const st = memoryStorage();
    const s0 = initialState();
    saveGame(st, { ...s0, owned: { ...s0.owned, drums: 10 } }, 1_700_000_000_000 - 600_000);
    setup(st);
    expect(screen.getByText(/자리 비운 동안/)).not.toHaveTextContent('곡');
  });

  it('설정 통계: 앨범을 내면 발매 앨범·팬이 보인다', async () => {
    const st = memoryStorage();
    saveGame(st, { ...initialState(), albumsReleased: 2, fans: D(1234) }, 1_700_000_000_000);
    const { user } = setup(st);
    await user.click(screen.getByRole('tab', { name: '설정' }));
    const stats = within(screen.getByText('발매한 앨범').closest('dl')!);
    expect(stats.getByText('발매한 앨범').nextElementSibling).toHaveTextContent('2');
    expect(stats.getByText('팬').nextElementSibling).toHaveTextContent('1,234');
  });

  it('설정 통계: 앨범이 없으면 발매 앨범·팬 줄이 없다', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('tab', { name: '설정' }));
    expect(screen.queryByText('발매한 앨범')).toBeNull();
  });

  it('엔딩 모달이 뜨고 계속하기로 닫힌다', async () => {
    const { game, user } = setup();
    act(() => game.dispatch({ type: 'devAdd', what: 'albums', amount: 5 }));
    expect(screen.getByRole('dialog')).toHaveTextContent('앨범 5장 발매');
    await user.click(screen.getByRole('button', { name: '계속하기' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(game.getSnapshot().state.endingSeen).toBe(true);
  });

  it('엔딩 모달: 계속하기에 초점이 가고 Escape로 닫힌다', async () => {
    const { game, user } = setup();
    act(() => game.dispatch({ type: 'devAdd', what: 'albums', amount: 5 }));
    expect(screen.getByRole('button', { name: '계속하기' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(game.getSnapshot().state.endingSeen).toBe(true);
  });

  it('받을 작곡 포인트는 곡 목표에 닿았을 때만 보인다', () => {
    const { game } = setup();
    expect(screen.queryByText(/받을 작곡 포인트 \+/)).toBeNull();
    act(() => game.dispatch({ type: 'devAddNotes', amount: FIRST_SONG_GOAL }));
    expect(screen.getByText(/받을 작곡 포인트 \+1/)).toBeInTheDocument();
  });

  it('맡은 첫 악기가 안 보여도(곡 처음) 열린 매니저 토글은 모두 보인다', () => {
    const { game } = setup();
    act(() => game.dispatch({ type: 'devAdd', what: 'songs', amount: 7 }));
    expect(screen.queryByRole('button', { name: '리듬기타 구매' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: /드럼·베이스 매니저/ })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /리듬기타·키보드 매니저/ })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /리드기타 매니저/ })).toBeNull();
  });

  it('고른 탭이 닫혀 악기 탭으로 돌아가면, 그 탭이 다시 열려도 저절로 돌아가지 않는다', async () => {
    const { game, user } = setup();
    act(() => game.dispatch({ type: 'devAdd', what: 'songs', amount: 1 }));
    await user.click(screen.getByRole('tab', { name: '선곡' }));
    act(() => game.dispatch({ type: 'importCode', code: exportCode(initialState(), 1) }));
    expect(screen.getByRole('tab', { name: '악기' })).toHaveAttribute('aria-selected', 'true');
    act(() => game.dispatch({ type: 'devAdd', what: 'songs', amount: 1 }));
    expect(screen.getByRole('tab', { name: '선곡' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: '악기' })).toHaveAttribute('aria-selected', 'true');
  });

  it('매니저가 열리면 악기 탭에 토글이 있고, 끌 수 있다', async () => {
    const { game, user } = setup();
    act(() => game.dispatch({ type: 'devAdd', what: 'songs', amount: 5 }));
    await user.click(screen.getByRole('checkbox', { name: /드럼·베이스 매니저/ }));
    expect(game.getSnapshot().state.managers.managerRhythm).toBe(false);
  });

  it('업그레이드 탭의 자동 구매 토글을 끄고 켠다', async () => {
    const { game, user } = setup();
    act(() => game.dispatch({ type: 'devAdd', what: 'songs', amount: 9 }));
    await user.click(screen.getByRole('tab', { name: '업그레이드' }));
    const box = screen.getByRole('checkbox', { name: /자동 구매/ });
    const before = game.getSnapshot().state.managers.autoUpgrades;
    await user.click(box);
    expect(game.getSnapshot().state.managers.autoUpgrades).toBe(!before);
    await user.click(box);
    expect(game.getSnapshot().state.managers.autoUpgrades).toBe(before);
  });

  it('루퍼 표시: 열리면 녹음 안내, 한 마디 치고 다음 마디가 되면 반복 표시', () => {
    const clock = { perf: 1000 };
    const game = new Game({ perfNow: () => clock.perf, wallNow: () => 1_700_000_000_000, storage: memoryStorage() });
    render(
      <GameProvider game={game}>
        <App />
      </GameProvider>,
    );
    act(() => game.dispatch({ type: 'devAdd', what: 'songs', amount: 3 }));
    expect(screen.getByText('루퍼: 한 마디 쳐서 녹음')).toBeInTheDocument();
    act(() => game.dispatch({ type: 'tap' })); // 박 0
    const barMs = (60000 / game.getSnapshot().state.song.bpm) * game.getSnapshot().state.song.meter;
    clock.perf += barMs * 1.5; // 다음 마디 안
    act(() => game.step());
    expect(screen.getByText('루퍼 ●(1박 반복)')).toBeInTheDocument();
  });

  it('앨범 탭에서 페달을 사고 장착한다', async () => {
    const { game, user } = setup();
    act(() => {
      game.dispatch({ type: 'devAdd', what: 'songs', amount: 10 });
      game.dispatch({ type: 'devAdd', what: 'albums', amount: 1 });
      game.dispatch({ type: 'devAdd', what: 'fans', amount: 5 });
    });
    await user.click(screen.getByRole('tab', { name: '앨범' }));
    await user.click(screen.getByRole('button', { name: '오버드라이브 구매' }));
    expect(game.getSnapshot().state.pedals.overdrive).toBe(1);
    await user.click(screen.getByRole('button', { name: '오버드라이브 장착' }));
    expect(game.getSnapshot().state.equipped).toContain('overdrive');
    expect(screen.getByRole('button', { name: '오버드라이브 해제' })).toBeInTheDocument();
    expect(screen.getByText('현재 리드기타·리듬기타 생산 ×1.75 → 다음 리드기타·리듬기타 생산 ×2.5')).toBeInTheDocument();
    expect(screen.getByText('패드 획득 ×1.75 (Lv 1 기준)')).toBeInTheDocument();
  });

  it('자동 곡 완성 최소 포인트: 지우면 값이 그대로, "20"을 치면 20, 나가면 입력칸이 게임 값으로', async () => {
    const { game, user } = setup();
    act(() => {
      game.dispatch({ type: 'devAdd', what: 'songs', amount: 10 });
      game.dispatch({ type: 'devAdd', what: 'albums', amount: 1 });
      game.dispatch({ type: 'setAutoComplete', enabled: true, minPoints: 5 });
    });
    await user.click(screen.getByRole('tab', { name: '앨범' }));
    const input = screen.getByLabelText('자동 곡 완성 최소 포인트') as HTMLInputElement;
    await user.clear(input);
    expect(game.getSnapshot().state.autoComplete.minPoints).toBe(5);
    expect(input.value).toBe('');
    await user.type(input, '20');
    expect(game.getSnapshot().state.autoComplete.minPoints).toBe(20);
    expect(input.value).toBe('20');
    await user.clear(input);
    await user.tab();
    expect(input.value).toBe('20');
    expect(game.getSnapshot().state.autoComplete).toEqual({ enabled: true, minPoints: 20 });
  });
});
