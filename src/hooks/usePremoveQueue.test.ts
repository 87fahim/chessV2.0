import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { consumePremoveAfterOpponentMove } from '../lib/chess/premoveUtils';
import { isPlayersTurn } from '../features/onlinePlay/onlinePlayUtils';
import { usePremoveQueue } from './usePremoveQueue';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('usePremoveQueue', () => {
  it('queues premoves and exposes all highlighted squares', () => {
    const { result } = renderHook(() => usePremoveQueue());

    act(() => {
      result.current.addPremove('e2', 'e4');
      result.current.addPremove('g1', 'f3');
    });

    expect(result.current.queue).toEqual([
      { from: 'e2', to: 'e4', promotion: undefined },
      { from: 'g1', to: 'f3', promotion: undefined },
    ]);
    expect([...result.current.premoveSquares].sort()).toEqual(['e2', 'e4', 'f3', 'g1']);
  });

  it('dequeues the first premove when it is legal for the current position', () => {
    const { result } = renderHook(() => usePremoveQueue());

    act(() => {
      result.current.addPremove('e2', 'e4');
    });

    let processed = null;
    act(() => {
      processed = result.current.processNextPremove(START_FEN);
    });

    expect(processed).toEqual({ from: 'e2', to: 'e4', promotion: undefined });
    expect(result.current.queue).toEqual([]);
  });

  it('clears the full queue when the first premove is illegal', () => {
    const { result } = renderHook(() => usePremoveQueue());

    act(() => {
      result.current.addPremove('e2', 'e5');
      result.current.addPremove('g1', 'f3');
    });

    let processed = null;
    act(() => {
      processed = result.current.processNextPremove(START_FEN);
    });

    expect(processed).toBeNull();
    expect(result.current.queue).toEqual([]);
  });

  it('queues a premove and applies it when the turn changes', () => {
    const afterWhiteE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
    const afterBlackE5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2';
    const { result } = renderHook(() => usePremoveQueue());

    act(() => {
      result.current.addPremove('g1', 'f3');
    });

    expect(result.current.queue).toEqual([{ from: 'g1', to: 'f3', promotion: undefined }]);

    let applied = null;
    act(() => {
      applied = consumePremoveAfterOpponentMove({
        previousFen: afterWhiteE4,
        nextFen: afterBlackE5,
        enabled: true,
        isPlayerTurn: isPlayersTurn(afterBlackE5, 'white'),
        processNextPremove: result.current.processNextPremove,
      });
    });

    expect(applied).toEqual({ from: 'g1', to: 'f3', promotion: undefined });
    expect(result.current.queue).toEqual([]);
  });
});
