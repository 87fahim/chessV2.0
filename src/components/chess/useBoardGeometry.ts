import { useCallback, useEffect, useRef, useState } from 'react';
import { squareFromPoint } from '../../lib/chess/boardUtils';

/**
 * Tracks the rendered square size of the board element and maps
 * page coordinates back to a square name (for drag & drop).
 */
export function useBoardGeometry(
  boardSquares: string[][],
  onBoardHeightChange?: (height: number) => void,
) {
  const boardRef = useRef<HTMLDivElement>(null);
  const [squareSize, setSquareSize] = useState(0);
  const onBoardHeightChangeRef = useRef(onBoardHeightChange);
  onBoardHeightChangeRef.current = onBoardHeightChange;

  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const rect = el.getBoundingClientRect();
      setSquareSize(rect.width / 8);
      onBoardHeightChangeRef.current?.(Math.round(rect.height));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const squareAtPoint = useCallback(
    (px: number, py: number): string | null => {
      const el = boardRef.current;
      if (!el) return null;
      return squareFromPoint(boardSquares, el.getBoundingClientRect(), squareSize, px, py);
    },
    [boardSquares, squareSize],
  );

  return { boardRef, squareSize, squareAtPoint };
}
