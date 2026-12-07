import { useEffect } from 'react';
import { useAppDispatch } from '../../hooks/useStore';
import {
  gameOver,
  resetGame,
  setFen,
  setFlipped,
  setLastMove,
  setStatus,
} from '../game/gameSlice';
import type { OnlineGameState } from '../../hooks/onlineGameState';
import { boardFlippedForColor } from './onlinePlayUtils';

/**
 * Mirrors socket game state into gameSlice so ChessBoard selection/orientation
 * stay in the existing gameplay store. Optimistic moves still write gameSlice
 * directly; this hook keeps the socket copy in sync after server events.
 */
export function useOnlineBoardSync(onlineGame: OnlineGameState) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (onlineGame.gameId && onlineGame.fen) {
      dispatch(setFen(onlineGame.fen));
    }
  }, [dispatch, onlineGame.gameId, onlineGame.fen]);

  useEffect(() => {
    if (!onlineGame.gameId) return;
    const moves = onlineGame.moves;
    if (moves.length > 0) {
      const lastMove = moves[moves.length - 1];
      dispatch(setLastMove({ from: lastMove.from, to: lastMove.to }));
    }
  }, [dispatch, onlineGame.gameId, onlineGame.moves]);

  useEffect(() => {
    if (onlineGame.gameId && onlineGame.status === 'active') {
      dispatch(setStatus('playing'));
    }
  }, [dispatch, onlineGame.gameId, onlineGame.status]);

  useEffect(() => {
    return () => {
      dispatch(resetGame());
    };
  }, [dispatch]);

  useEffect(() => {
    if (onlineGame.yourColor) {
      dispatch(setFlipped(boardFlippedForColor(onlineGame.yourColor)));
    }
  }, [dispatch, onlineGame.gameId, onlineGame.yourColor]);

  useEffect(() => {
    if ((onlineGame.status === 'completed' || onlineGame.status === 'abandoned') && onlineGame.result !== '*') {
      dispatch(gameOver({ result: onlineGame.result, reason: onlineGame.terminationReason || undefined }));
    }
  }, [dispatch, onlineGame.result, onlineGame.status, onlineGame.terminationReason]);
}
