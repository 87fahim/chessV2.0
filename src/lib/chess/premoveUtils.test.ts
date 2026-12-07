import { describe, expect, it, vi } from 'vitest';
import { consumePremoveAfterOpponentMove } from './premoveUtils';

describe('consumePremoveAfterOpponentMove', () => {
  const afterWhiteE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
  const afterBlackE5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2';
  const startingFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const queued = { from: 'g1', to: 'f3' };

  it('applies a queued premove when the opponent moves and it becomes the player turn', () => {
    const processNextPremove = vi.fn().mockReturnValue(queued);

    expect(
      consumePremoveAfterOpponentMove({
        previousFen: afterWhiteE4,
        nextFen: afterBlackE5,
        enabled: true,
        isPlayerTurn: true,
        processNextPremove,
      }),
    ).toEqual(queued);
    expect(processNextPremove).toHaveBeenCalledWith(afterBlackE5);
  });

  it('does not dequeue while it is still the opponent turn', () => {
    const processNextPremove = vi.fn().mockReturnValue(queued);

    expect(
      consumePremoveAfterOpponentMove({
        previousFen: startingFen,
        nextFen: afterWhiteE4,
        enabled: true,
        isPlayerTurn: false,
        processNextPremove,
      }),
    ).toBeNull();
    expect(processNextPremove).not.toHaveBeenCalled();
  });

  it('ignores an unchanged position', () => {
    const processNextPremove = vi.fn().mockReturnValue(queued);

    expect(
      consumePremoveAfterOpponentMove({
        previousFen: afterBlackE5,
        nextFen: afterBlackE5,
        enabled: true,
        isPlayerTurn: true,
        processNextPremove,
      }),
    ).toBeNull();
    expect(processNextPremove).not.toHaveBeenCalled();
  });
});
