import { configureStore } from '@reduxjs/toolkit';
import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import gameReducer from '../game/gameSlice';
import authReducer from '../auth/authSlice';
import settingsReducer from '../settings/settingsSlice';
import savedGamesReducer from '../savedGames/savedGamesSlice';
import userDomainReducer from '../auth/userSlice';
import { INITIAL_ONLINE } from '../../hooks/onlineGameState';
import { DEFAULT_FEN } from '../../lib/chess/fen';
import { useOnlineBoardSync } from './useOnlineBoardSync';

const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';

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

describe('useOnlineBoardSync', () => {
  it('copies socket fen, last move, and playing status into gameSlice', () => {
    const store = makeStore();
    renderHook(
      () =>
        useOnlineBoardSync({
          ...INITIAL_ONLINE,
          gameId: 'g1',
          fen: AFTER_E4,
          status: 'active',
          yourColor: 'white',
          moves: [{ from: 'e2', to: 'e4', san: 'e4', ply: 1 }],
        }),
      { wrapper: wrapperFor(store) },
    );

    expect(store.getState().game.fen).toBe(AFTER_E4);
    expect(store.getState().game.lastMove).toEqual({ from: 'e2', to: 'e4' });
    expect(store.getState().game.status).toBe('playing');
    expect(store.getState().game.isFlipped).toBe(false);
  });

  it('sits black at the bottom when the socket color is black', () => {
    const store = makeStore();
    renderHook(
      () =>
        useOnlineBoardSync({
          ...INITIAL_ONLINE,
          gameId: 'g1',
          fen: DEFAULT_FEN,
          status: 'active',
          yourColor: 'black',
        }),
      { wrapper: wrapperFor(store) },
    );

    expect(store.getState().game.isFlipped).toBe(true);
  });

  it('marks the slice finished when the socket game ends', () => {
    const store = makeStore();
    renderHook(
      () =>
        useOnlineBoardSync({
          ...INITIAL_ONLINE,
          gameId: 'g1',
          fen: AFTER_E4,
          status: 'completed',
          result: '1-0',
          terminationReason: 'checkmate',
        }),
      { wrapper: wrapperFor(store) },
    );

    expect(store.getState().game.status).toBe('finished');
    expect(store.getState().game.result).toBe('1-0');
    expect(store.getState().game.terminationReason).toBe('checkmate');
  });

  it('resets the gameplay store when Online Play unmounts', () => {
    const store = makeStore();
    const { unmount } = renderHook(
      () =>
        useOnlineBoardSync({
          ...INITIAL_ONLINE,
          gameId: 'g1',
          fen: AFTER_E4,
          status: 'active',
          yourColor: 'white',
        }),
      { wrapper: wrapperFor(store) },
    );

    expect(store.getState().game.fen).toBe(AFTER_E4);
    unmount();
    expect(store.getState().game.fen).toBe(DEFAULT_FEN);
    expect(store.getState().game.status).toBe('idle');
  });
});
