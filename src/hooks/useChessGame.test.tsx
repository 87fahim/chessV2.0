import { act, renderHook } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import gameReducer from '../features/game/gameSlice';
import authReducer from '../features/auth/authSlice';
import settingsReducer from '../features/settings/settingsSlice';
import savedGamesReducer from '../features/savedGames/savedGamesSlice';
import userDomainReducer from '../features/auth/userSlice';

const { analyze } = vi.hoisted(() => ({ analyze: vi.fn() }));

vi.mock('../services/stockfishClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/stockfishClient')>();
  return {
    ...actual,
    getStockfishService: () => ({
      analyze,
      init: vi.fn(),
      destroy: vi.fn(),
    }),
  };
});

vi.mock('../lib/sound/gameSounds', () => ({
  playSoundEffect: vi.fn(),
}));

import { useChessGame } from './useChessGame';

function makeStore() {
  return configureStore({
    reducer: {
      game: gameReducer,
      auth: authReducer,
      settings: settingsReducer,
      savedGames: savedGamesReducer,
      userDomain: userDomainReducer,
    },
  });
}

function wrapperFor(store: ReturnType<typeof makeStore>) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <Provider store={store}>{children}</Provider>;
  };
}

describe('useChessGame computer think timer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    analyze.mockReset();
    analyze.mockResolvedValue({ bestMove: 'e7e5', depth: 8 });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not send a computer request after the page unmounts', async () => {
    const store = makeStore();
    const { result, unmount } = renderHook(() => useChessGame(), {
      wrapper: wrapperFor(store),
    });

    act(() => {
      result.current.startNewGame('vs-computer', 'b', 'easy');
    });

    unmount();
    await act(async () => {
      await vi.runAllTimersAsync();
    });

    expect(analyze).not.toHaveBeenCalled();
  });

  it('plays a controlled engine reply after the player moves', async () => {
    const store = makeStore();
    const { result } = renderHook(() => useChessGame(), {
      wrapper: wrapperFor(store),
    });

    act(() => {
      result.current.startNewGame('vs-computer', 'w', 'easy');
    });
    act(() => {
      result.current.handleMove('e2', 'e4');
    });

    await act(async () => {
      await vi.runAllTimersAsync();
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(store.getState().game.moves).toEqual(['e4', 'e5']);
  });
});
