import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

class ResizeObserverStub {
  callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe(target: Element) {
    this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {}
}

const originalSetPointerCapture = HTMLElement.prototype.setPointerCapture;
const originalReleasePointerCapture = HTMLElement.prototype.releasePointerCapture;

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  HTMLElement.prototype.setPointerCapture = vi.fn();
  HTMLElement.prototype.releasePointerCapture = vi.fn();
});

afterEach(() => {
  cleanup();
});

afterAll(() => {
  HTMLElement.prototype.setPointerCapture = originalSetPointerCapture;
  HTMLElement.prototype.releasePointerCapture = originalReleasePointerCapture;
  vi.unstubAllGlobals();
});
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import theme from '../../styles/theme';
import { DEFAULT_FEN } from '../../lib/chess/fen';
import ChessBoard from './ChessBoard';

describe('ChessBoard without gameplay store', () => {
  it('renders a supplied position using only props and callbacks', () => {
    const onMove = vi.fn();
    const onSelectSquare = vi.fn();
    const onClearSelection = vi.fn();
    const onPromotionPending = vi.fn();

    render(
      <ThemeProvider theme={theme}>
        <ChessBoard
          mode="practice"
          fen={DEFAULT_FEN}
          selectedSquare={null}
          legalMoves={[]}
          lastMove={null}
          isFlipped={false}
          promotionPending={null}
          status="playing"
          onMove={onMove}
          onSelectSquare={onSelectSquare}
          onClearSelection={onClearSelection}
          onPromotionPending={onPromotionPending}
        />
      </ThemeProvider>,
    );

    const board = screen.getByTestId('chess-board');
    expect(board.getAttribute('data-orientation')).toBe('white');
    expect(board.getAttribute('data-mode')).toBe('practice');
    expect(board.querySelector('[data-square="e2"] img[alt="wp"]')).not.toBeNull();
    expect(board.querySelector('[data-square="e4"] img')).toBeNull();
  });

  it('queues a click premove while it is the opponent turn', () => {
    const onMove = vi.fn();
    const onPremove = vi.fn();
    const onSelectSquare = vi.fn();
    const onClearSelection = vi.fn();
    const onPromotionPending = vi.fn();

    render(
      <ThemeProvider theme={theme}>
        <ChessBoard
          mode="online"
          fen={DEFAULT_FEN}
          selectedSquare={null}
          legalMoves={[]}
          lastMove={null}
          isFlipped
          promotionPending={null}
          status="playing"
          playerColor="b"
          onMove={onMove}
          onPremove={onPremove}
          onSelectSquare={onSelectSquare}
          onClearSelection={onClearSelection}
          onPromotionPending={onPromotionPending}
        />
      </ThemeProvider>,
    );

    const e7 = screen.getByTestId('chess-board').querySelector('[data-square="e7"]');
    const e5 = screen.getByTestId('chess-board').querySelector('[data-square="e5"]');
    expect(e7).not.toBeNull();
    expect(e5).not.toBeNull();

    fireEvent.pointerDown(e7!, { pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(e7!, { pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerDown(e5!, { pointerId: 2, clientX: 20, clientY: 20 });
    fireEvent.pointerUp(e5!, { pointerId: 2, clientX: 20, clientY: 20 });

    expect(onPremove).toHaveBeenCalledWith('e7', 'e5');
    expect(onMove).not.toHaveBeenCalled();
  });

  it('queues a drag premove while it is the opponent turn', async () => {
    const onMove = vi.fn();
    const onPremove = vi.fn();
    const onSelectSquare = vi.fn();
    const onClearSelection = vi.fn();
    const onPromotionPending = vi.fn();

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      width: 800,
      height: 800,
      right: 800,
      bottom: 800,
      toJSON() {
        return {};
      },
    } as DOMRect);

    render(
      <ThemeProvider theme={theme}>
        <ChessBoard
          mode="online"
          fen={DEFAULT_FEN}
          selectedSquare={null}
          legalMoves={[]}
          lastMove={null}
          isFlipped
          promotionPending={null}
          status="playing"
          playerColor="b"
          onMove={onMove}
          onPremove={onPremove}
          onSelectSquare={onSelectSquare}
          onClearSelection={onClearSelection}
          onPromotionPending={onPromotionPending}
        />
      </ThemeProvider>,
    );

    const board = screen.getByTestId('chess-board');
    const e7 = board.querySelector('[data-square="e7"]');
    expect(e7).not.toBeNull();

    await act(async () => {
      fireEvent.pointerDown(e7!, { pointerId: 1, clientX: 350, clientY: 650 });
      fireEvent.pointerMove(board, { pointerId: 1, clientX: 350, clientY: 450 });
      fireEvent.pointerUp(board, { pointerId: 1, clientX: 350, clientY: 450 });
    });

    expect(onPremove).toHaveBeenCalledTimes(1);
    expect(onPremove).toHaveBeenCalledWith('e7', 'e5');
    expect(onMove).not.toHaveBeenCalled();
  });
});
