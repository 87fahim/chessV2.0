import type { PieceColor } from '../../types/chess';
import type { GameStatus } from '../../types/game';

export interface ChessBoardLastMove {
  from: string;
  to: string;
}

export interface ChessBoardPromotionPending {
  from: string;
  to: string;
}

export interface ChessBoardAppearance {
  boardTheme?: string;
  moveColorTheme?: string;
  showCoordinates?: boolean;
  showLegalMoves?: boolean;
  highlightLastMove?: boolean;
  highlightCheck?: boolean;
  animationsEnabled?: boolean;
  autoPromotion?: boolean;
  moveConfirmationEnabled?: boolean;
}

export const DEFAULT_CHESS_BOARD_APPEARANCE: Required<ChessBoardAppearance> = {
  boardTheme: 'wood2',
  moveColorTheme: 'classic',
  showCoordinates: true,
  showLegalMoves: true,
  highlightLastMove: true,
  highlightCheck: true,
  animationsEnabled: true,
  autoPromotion: false,
  moveConfirmationEnabled: false,
};

/** Single mapping from persisted settings to board appearance props. */
export function appearanceFromSettings(settings: {
  boardTheme?: string;
  moveColorTheme?: string;
  showCoordinates?: boolean;
  showLegalMoves?: boolean;
  highlightLastMove?: boolean;
  highlightCheck?: boolean;
  animationEnabled?: boolean;
  autoPromotion?: boolean;
  moveConfirmation?: boolean;
}): ChessBoardAppearance {
  return {
    boardTheme: settings.boardTheme,
    moveColorTheme: settings.moveColorTheme,
    showCoordinates: settings.showCoordinates === true,
    showLegalMoves: settings.showLegalMoves !== false,
    highlightLastMove: settings.highlightLastMove !== false,
    highlightCheck: settings.highlightCheck !== false,
    animationsEnabled: settings.animationEnabled !== false,
    autoPromotion: settings.autoPromotion !== false,
    moveConfirmationEnabled: settings.moveConfirmation === true,
  };
}

/** Gameplay state the board renders. Selection lives here because it is board UI, not a chess rule. */
export interface ChessBoardViewState {
  fen: string;
  selectedSquare: string | null;
  legalMoves: string[];
  lastMove: ChessBoardLastMove | null;
  isFlipped: boolean;
  promotionPending: ChessBoardPromotionPending | null;
  status: GameStatus;
}

export interface ChessBoardPremove {
  from: string;
  to: string;
  promotion?: string;
}

/** User actions the board reports. Move legality and submission stay with the parent. */
export interface ChessBoardHandlers {
  onSelectSquare: (payload: { square: string | null; legalMoves: string[] }) => void;
  onClearSelection: () => void;
  onPromotionPending: (pending: ChessBoardPromotionPending | null) => void;
  onMove: (from: string, to: string, promotion?: string) => void;
  onPremove?: (from: string, to: string, promotion?: string) => void;
  onClearPremoves?: () => void;
}

export interface ChessBoardProps extends ChessBoardViewState, ChessBoardHandlers {
  appearance?: ChessBoardAppearance;
  /** Distinguishes Practice / VS Computer / Online in tests and failure messages. */
  mode?: string;
  playerColor?: PieceColor;
  premoveQueue?: ChessBoardPremove[];
  premoveSquares?: Set<string>;
}

export type ChessBoardStoreBindings = Pick<
  ChessBoardProps,
  | 'fen'
  | 'selectedSquare'
  | 'legalMoves'
  | 'lastMove'
  | 'isFlipped'
  | 'promotionPending'
  | 'status'
  | 'appearance'
  | 'onSelectSquare'
  | 'onClearSelection'
  | 'onPromotionPending'
>;
