import type { PieceColor, PieceType } from '../../types/chess';

export interface PieceOnBoard {
  color: PieceColor;
  type: PieceType;
}

export type BoardPosition = Record<string, PieceOnBoard>;

export type DragSource =
  | { type: 'board'; square: string; piece: PieceOnBoard }
  | { type: 'spare'; piece: PieceOnBoard };
