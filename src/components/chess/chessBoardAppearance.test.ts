import { describe, expect, it } from 'vitest';
import { appearanceFromSettings, DEFAULT_CHESS_BOARD_APPEARANCE } from './chessBoardTypes';

describe('appearanceFromSettings', () => {
  it('maps guest defaults the same way every board does', () => {
    expect(appearanceFromSettings({
      boardTheme: 'wood2',
      moveColorTheme: 'classic',
      showCoordinates: true,
      showLegalMoves: true,
      highlightLastMove: true,
      highlightCheck: true,
      animationEnabled: true,
      autoPromotion: false,
      moveConfirmation: false,
    })).toEqual({
      boardTheme: 'wood2',
      moveColorTheme: 'classic',
      showCoordinates: true,
      showLegalMoves: true,
      highlightLastMove: true,
      highlightCheck: true,
      animationsEnabled: true,
      autoPromotion: false,
      moveConfirmationEnabled: false,
    });
  });

  it('treats missing flags like the previous in-board settings reads', () => {
    expect(appearanceFromSettings({})).toEqual({
      boardTheme: undefined,
      moveColorTheme: undefined,
      showCoordinates: false,
      showLegalMoves: true,
      highlightLastMove: true,
      highlightCheck: true,
      animationsEnabled: true,
      autoPromotion: true,
      moveConfirmationEnabled: false,
    });
  });

  it('keeps explicit defaults for store-free rendering', () => {
    expect(DEFAULT_CHESS_BOARD_APPEARANCE.boardTheme).toBe('wood2');
    expect(DEFAULT_CHESS_BOARD_APPEARANCE.autoPromotion).toBe(false);
  });
});
