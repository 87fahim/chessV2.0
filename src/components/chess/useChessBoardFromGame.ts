import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../../hooks/useStore';
import {
  clearSelection,
  setPromotionPending,
  setSelectedSquare,
} from '../../features/game/gameSlice';
import { appearanceFromSettings, type ChessBoardStoreBindings } from './chessBoardTypes';

/**
 * Maps gameplay Redux state onto ChessBoard props so the board itself
 * does not import gameSlice.
 */
export function useChessBoardFromGame(options?: {
  /** Practice is always interactive even when gameSlice.status is still idle. */
  interactive?: boolean;
}): ChessBoardStoreBindings {
  const dispatch = useAppDispatch();
  const game = useAppSelector((s) => s.game);
  const settings = useAppSelector((s) => s.settings.data);

  const onSelectSquare = useCallback(
    (payload: { square: string | null; legalMoves: string[] }) => {
      dispatch(setSelectedSquare(payload));
    },
    [dispatch],
  );

  const onClearSelection = useCallback(() => {
    dispatch(clearSelection());
  }, [dispatch]);

  const onPromotionPending = useCallback(
    (pending: { from: string; to: string } | null) => {
      dispatch(setPromotionPending(pending));
    },
    [dispatch],
  );

  return {
    fen: game.fen,
    selectedSquare: game.selectedSquare,
    legalMoves: game.legalMoves,
    lastMove: game.lastMove,
    isFlipped: game.isFlipped,
    promotionPending: game.promotionPending,
    status: options?.interactive ? 'playing' : game.status,
    appearance: appearanceFromSettings(settings),
    onSelectSquare,
    onClearSelection,
    onPromotionPending,
  };
}
