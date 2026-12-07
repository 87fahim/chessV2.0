import { configureStore } from '@reduxjs/toolkit';
import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import gameReducer, { newGame } from '../../features/game/gameSlice';
import authReducer from '../../features/auth/authSlice';
import settingsReducer from '../../features/settings/settingsSlice';
import savedGamesReducer from '../../features/savedGames/savedGamesSlice';
import userDomainReducer from '../../features/auth/userSlice';
import { appearanceFromSettings } from './chessBoardTypes';
import { useChessBoardFromGame } from './useChessBoardFromGame';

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

describe('useChessBoardFromGame', () => {
  it('keeps VS Computer and Online on the slice status', () => {
    const store = makeStore();
    const { result } = renderHook(() => useChessBoardFromGame(), {
      wrapper: wrapperFor(store),
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.fen).toContain('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR');
  });

  it('lets Practice stay interactive while the slice is still idle', () => {
    const store = makeStore();
    const { result } = renderHook(() => useChessBoardFromGame({ interactive: true }), {
      wrapper: wrapperFor(store),
    });

    expect(store.getState().game.status).toBe('idle');
    expect(result.current.status).toBe('playing');
  });

  it('follows playing status after a VS Computer game starts', () => {
    const store = makeStore();
    store.dispatch(newGame({ mode: 'vs-computer', playerColor: 'w', difficulty: 'easy' }));
    const { result } = renderHook(() => useChessBoardFromGame(), {
      wrapper: wrapperFor(store),
    });

    expect(result.current.status).toBe('playing');
    expect(result.current.isFlipped).toBe(false);
  });

  it('maps board appearance from settings in one place', () => {
    const store = makeStore();
    const { result } = renderHook(() => useChessBoardFromGame(), {
      wrapper: wrapperFor(store),
    });

    expect(result.current.appearance).toEqual(
      appearanceFromSettings(store.getState().settings.data),
    );
  });
});
