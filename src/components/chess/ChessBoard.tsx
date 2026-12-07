import React, { useCallback, useState, useRef, useEffect, useMemo } from 'react';
import { Box } from '@mui/material';
import { Chess } from 'chess.js';
import type { Square as ChessSquare } from 'chess.js';
import SquareComponent from './Square';
import PromotionDialog from './PromotionDialog';
import MoveConfirmationDialog from './MoveConfirmationDialog';
import DragPieceOverlay from './DragPieceOverlay';
import { useBoardGeometry } from './useBoardGeometry';
import { BOARD_THEME } from '../../lib/chess/boardTheme';
import {
  BOARD_POINTER_DRAG_THRESHOLD,
  FILES,
  getBoardSquares,
  getSquareColor,
  RANKS,
} from '../../lib/chess/boardUtils';
import { getLegalMoves, isPromotion } from '../../lib/chess/moveUtils';
import { computeVirtualOwnPieces, findKingSquare } from '../../lib/chess/premoveUtils';
import type { PieceColor, PieceType } from '../../types/chess';
import {
  DEFAULT_CHESS_BOARD_APPEARANCE,
  type ChessBoardProps,
} from './chessBoardTypes';

export type { ChessBoardProps } from './chessBoardTypes';

interface PendingMoveConfirmation {
  from: string;
  to: string;
  promotion?: string;
  fen: string;
}

const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  selectedSquare,
  legalMoves,
  lastMove,
  isFlipped,
  promotionPending,
  status,
  appearance,
  mode,
  playerColor,
  premoveQueue,
  premoveSquares,
  onMove,
  onSelectSquare,
  onClearSelection,
  onPromotionPending,
  onPremove,
  onClearPremoves,
}) => {
  const resolvedAppearance = { ...DEFAULT_CHESS_BOARD_APPEARANCE, ...appearance };
  const boardTheme = resolvedAppearance.boardTheme;
  const moveColorTheme = resolvedAppearance.moveColorTheme;
  const showCoordinates = resolvedAppearance.showCoordinates;
  const showLegalMoves = resolvedAppearance.showLegalMoves;
  const highlightLastMove = resolvedAppearance.highlightLastMove;
  const highlightCheck = resolvedAppearance.highlightCheck;
  const animationsEnabled = resolvedAppearance.animationsEnabled;
  const autoPromotion = resolvedAppearance.autoPromotion;
  const moveConfirmationEnabled = resolvedAppearance.moveConfirmationEnabled;

  /* --- Drag state --------------------------------------------------- */
  const [dragSource, setDragSource] = useState<string | null>(null);
  const [dragPiece, setDragPiece] = useState<{ color: PieceColor; type: PieceType } | null>(null);
  const [dragLegalMoves, setDragLegalMoves] = useState<string[]>([]);
  const [dragOverSquare, setDragOverSquare] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [pendingMoveConfirmation, setPendingMoveConfirmation] = useState<PendingMoveConfirmation | null>(null);

  /* Track whether pointer moved enough to be a drag */
  const pointerOrigin = useRef<{ x: number; y: number } | null>(null);
  const isDragging = useRef(false);
  const pendingClickSquare = useRef<string | null>(null);
  const dragSourceRef = useRef<string | null>(null);
  const dragLegalMovesRef = useRef<string[]>([]);

  /* --- Premove selection state -------------------------------------- */
  const [premoveFrom, setPremoveFrom] = useState<string | null>(null);
  const [premovePromotionPending, setPremovePromotionPending] = useState<{ from: string; to: string } | null>(null);

  const game = useMemo(() => new Chess(fen), [fen]);
  const boardSquares = getBoardSquares(isFlipped);
  const isInCheck = game.inCheck();
  const currentTurn = game.turn();

  const { boardRef, squareSize, squareAtPoint } = useBoardGeometry(boardSquares);

  const virtualOwnPieces = useMemo(
    () => computeVirtualOwnPieces(game, playerColor, premoveQueue),
    [game, playerColor, premoveQueue],
  );

  /** True when the player can queue premoves (opponent's turn, game active). */
  const inPremoveMode = !!(onPremove && playerColor && currentTurn !== playerColor && status === 'playing');

  /* Clear premove selection when leaving premove mode */
  useEffect(() => {
    if (!inPremoveMode) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPremoveFrom(null);
    }
  }, [inPremoveMode]);

  const requestMove = useCallback(
    (from: string, to: string, promotion?: string) => {
      if (moveConfirmationEnabled) {
        setPendingMoveConfirmation({ from, to, promotion, fen });
        onClearSelection();
        return;
      }

      onMove(from, to, promotion);
    },
    [fen, moveConfirmationEnabled, onClearSelection, onMove],
  );

  const activePendingMoveConfirmation =
    pendingMoveConfirmation && pendingMoveConfirmation.fen === fen && status === 'playing'
      ? pendingMoveConfirmation
      : null;

  /* ---- Click handler (used when pointer released without drag) ----- */
  const handleClick = useCallback(
    (square: string) => {
      if (status !== 'playing') return;
      if (promotionPending || premovePromotionPending) return;

      /* ---------- Premove click mode ---------- */
      if (inPremoveMode) {
        if (premoveFrom) {
          // Clicked same square → deselect
          if (premoveFrom === square) {
            setPremoveFrom(null);
            onClearSelection();
            return;
          }

          // Clicked an actual own piece on the real board → switch selection
          const actualPiece = game.get(square as ChessSquare);
          if (actualPiece && actualPiece.color === playerColor) {
            setPremoveFrom(square);
            onSelectSquare({ square, legalMoves: [] });
            return;
          }

          // Any other square → queue premove, auto-select destination for unlimited chaining
          // Check if this looks like a pawn promotion
          const srcType = virtualOwnPieces.get(premoveFrom);
          if (srcType === 'p') {
            const promoRank = playerColor === 'w' ? '8' : '1';
            if (square[1] === promoRank) {
              if (autoPromotion) {
                onPremove!(premoveFrom, square, 'q');
                setPremoveFrom(square);
                onSelectSquare({ square, legalMoves: [] });
                return;
              }
              setPremovePromotionPending({ from: premoveFrom, to: square });
              return;
            }
          }

          onPremove!(premoveFrom, square);
          // Keep destination selected so user can keep chaining indefinitely
          setPremoveFrom(square);
          onSelectSquare({ square, legalMoves: [] });
          return;
        }

        // No source selected yet → allow selecting actual own piece or any premove destination square
        const piece = game.get(square as ChessSquare);
        const isActualOwnPiece = piece && piece.color === playerColor;
        const isVirtualOwnPiece = !!playerColor && virtualOwnPieces.has(square);
        const isPremoveDestination = premoveSquares?.has(square) ?? false;
        if (isActualOwnPiece || isVirtualOwnPiece || isPremoveDestination) {
          setPremoveFrom(square);
          onSelectSquare({ square, legalMoves: [] });
        }
        return;
      }

      /* ---------- Normal click mode ---------- */
      if (selectedSquare && legalMoves.includes(square)) {
        if (isPromotion(game, selectedSquare, square)) {
          if (autoPromotion) {
            requestMove(selectedSquare, square, 'q');
          } else {
            onPromotionPending({ from: selectedSquare, to: square });
          }
        } else {
          requestMove(selectedSquare, square);
        }
        return;
      }

      const piece = game.get(square as ChessSquare);
      if (piece && piece.color === currentTurn) {
        const moves = getLegalMoves(game, square);
        onSelectSquare({ square, legalMoves: moves });
        return;
      }

      onClearSelection();
    },
    [selectedSquare, legalMoves, status, promotionPending, premovePromotionPending, currentTurn, inPremoveMode, premoveFrom, playerColor, onClearSelection, onSelectSquare, onPromotionPending, onPremove, premoveSquares, game, virtualOwnPieces, autoPromotion, requestMove],
  );

  /* ---- Pointer handlers -------------------------------------------- */

  const handlePointerDown = useCallback(
    (e: React.PointerEvent, square: string) => {
      if (status !== 'playing' || promotionPending || premovePromotionPending) return;

      const piece = game.get(square as ChessSquare);

      // Store origin to detect drag vs click later
      pointerOrigin.current = { x: e.clientX, y: e.clientY };
      isDragging.current = false;
      pendingClickSquare.current = square;

      if (inPremoveMode) {
        const isActualOwnPiece = piece && piece.color === playerColor;
        const virtualType = playerColor ? virtualOwnPieces.get(square) : undefined;
        const isDraggable = isActualOwnPiece || !!virtualType;
        if (isDraggable) {
          const pColor = (piece?.color ?? playerColor) as PieceColor;
          const pType = (piece?.type ?? virtualType ?? 'p') as PieceType;
          setDragPiece({ color: pColor, type: pType });
          dragSourceRef.current = square;
          setDragSource(square);
          dragLegalMovesRef.current = [];
          setDragLegalMoves([]); // No legal-move hints for premoves
          onSelectSquare({ square, legalMoves: [] });
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }
        return;
      }

      const isOwnPiece = piece && piece.color === currentTurn;

      if (isOwnPiece) {
        // Prepare drag payload (don't start visual drag yet — wait for threshold)
        setDragPiece({ color: piece.color as PieceColor, type: piece.type as PieceType });
        const moves = getLegalMoves(game, square);
        dragSourceRef.current = square;
        setDragSource(square);
        dragLegalMovesRef.current = moves;
        setDragLegalMoves(moves);
        onSelectSquare({ square, legalMoves: moves });

        // Capture pointer so we get events even if cursor leaves the board
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      }
    },
    [status, promotionPending, premovePromotionPending, currentTurn, inPremoveMode, playerColor, onSelectSquare, game, virtualOwnPieces],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragSourceRef.current || !pointerOrigin.current) return;

      const dx = e.clientX - pointerOrigin.current.x;
      const dy = e.clientY - pointerOrigin.current.y;

      if (!isDragging.current) {
        if (Math.abs(dx) + Math.abs(dy) < BOARD_POINTER_DRAG_THRESHOLD) return;
        isDragging.current = true;
      }

      setCursorPos({ x: e.clientX, y: e.clientY });

      const sq = squareAtPoint(e.clientX, e.clientY);
      setDragOverSquare(sq);
    },
    [squareAtPoint],
  );

  const resetDragState = useCallback(() => {
    dragSourceRef.current = null;
    dragLegalMovesRef.current = [];
    setDragSource(null);
    setDragPiece(null);
    setDragLegalMoves([]);
    setDragOverSquare(null);
    setCursorPos(null);
    pointerOrigin.current = null;
    isDragging.current = false;
    pendingClickSquare.current = null;
  }, []);

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      const source = dragSourceRef.current;
      const legalMovesForDrag = dragLegalMovesRef.current;

      if (isDragging.current && source) {
        const toSquare = squareAtPoint(e.clientX, e.clientY);

        if (inPremoveMode) {
          // Premove drag drop
          if (toSquare && toSquare !== source) {
            const srcPiece = game.get(source as ChessSquare);
            if (srcPiece?.type === 'p') {
              const promoRank = playerColor === 'w' ? '8' : '1';
              if (toSquare[1] === promoRank) {
                if (autoPromotion) {
                  onPremove?.(source, toSquare, 'q');
                  setPremoveFrom(toSquare);
                  onSelectSquare({ square: toSquare, legalMoves: [] });
                  resetDragState();
                  return;
                }
                setPremovePromotionPending({ from: source, to: toSquare });
                setPremoveFrom(null);
                onClearSelection();
                resetDragState();
                return;
              }
            }
            onPremove?.(source, toSquare);
            // Auto-select destination for chaining
            setPremoveFrom(toSquare);
            onSelectSquare({ square: toSquare, legalMoves: [] });
          } else {
            setPremoveFrom(null);
            onClearSelection();
          }
        } else {
          // Normal drag drop
          if (toSquare && legalMovesForDrag.includes(toSquare)) {
            if (isPromotion(game, source, toSquare)) {
              if (autoPromotion) {
                requestMove(source, toSquare, 'q');
              } else {
                onPromotionPending({ from: source, to: toSquare });
              }
            } else {
              requestMove(source, toSquare);
            }
          } else {
            onClearSelection();
          }
        }
      } else if (pendingClickSquare.current) {
        // It was a click, not a drag
        handleClick(pendingClickSquare.current);
      }

      resetDragState();
    },
    [game, onSelectSquare, onClearSelection, onPromotionPending, onPremove, squareAtPoint, handleClick, inPremoveMode, playerColor, autoPromotion, requestMove, resetDragState],
  );

  /* ---- end pointer handlers --------------------------------------- */

  const handlePromotion = useCallback(
    (piece: string) => {
      if (promotionPending) {
        requestMove(promotionPending.from, promotionPending.to, piece);
        onPromotionPending(null);
      }
    },
    [promotionPending, requestMove, onPromotionPending],
  );

  const handlePromotionCancel = useCallback(() => {
    onPromotionPending(null);
    onClearSelection();
  }, [onPromotionPending, onClearSelection]);

  /* ---- Premove promotion handlers --------------------------------- */
  const handlePremovePromotion = useCallback(
    (piece: string) => {
      if (premovePromotionPending) {
        onPremove?.(premovePromotionPending.from, premovePromotionPending.to, piece);
        // Auto-select destination for chaining after promotion
        setPremoveFrom(premovePromotionPending.to);
        onSelectSquare({ square: premovePromotionPending.to, legalMoves: [] });
        setPremovePromotionPending(null);
      }
    },
    [premovePromotionPending, onPremove, onSelectSquare],
  );

  const handlePremovePromotionCancel = useCallback(() => {
    setPremovePromotionPending(null);
  }, []);

  const handleConfirmPendingMove = useCallback(() => {
    if (!activePendingMoveConfirmation) {
      return;
    }

    setPendingMoveConfirmation(null);
    onMove(
      activePendingMoveConfirmation.from,
      activePendingMoveConfirmation.to,
      activePendingMoveConfirmation.promotion,
    );
  }, [activePendingMoveConfirmation, onMove]);

  const handleCancelPendingMove = useCallback(() => {
    setPendingMoveConfirmation(null);
    onClearSelection();
  }, [onClearSelection]);

  /* ---- Right-click clears premoves -------------------------------- */
  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (onClearPremoves && premoveSquares && premoveSquares.size > 0) {
        e.preventDefault();
        onClearPremoves();
        setPremoveFrom(null);
        onClearSelection();
      }
    },
    [onClearPremoves, premoveSquares, onClearSelection],
  );

  const kingSquare = isInCheck ? findKingSquare(game, currentTurn) : null;

  const files = isFlipped ? [...FILES].reverse() : [...FILES];
  const ranks = isFlipped ? [...RANKS].reverse() : [...RANKS];

  return (
    <Box
      ref={boardRef}
      data-testid="chess-board"
      data-orientation={isFlipped ? 'black' : 'white'}
      data-mode={mode ?? 'unspecified'}
      data-turn={currentTurn}
      data-status={status}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onContextMenu={handleContextMenu}
      sx={{
        position: 'relative',
        width: '100%',
        maxWidth: '100%',
        mx: 0,
        userSelect: 'none',
      }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(8, 1fr)',
          gridTemplateRows: 'repeat(8, 1fr)',
          border: BOARD_THEME.border,
          borderRadius: BOARD_THEME.borderRadius,
          overflow: 'hidden',
          boxShadow: BOARD_THEME.boxShadow,
        }}
      >
        {boardSquares.map((row, rowIdx) =>
          row.map((square, colIdx) => {
            const piece = game.get(square as ChessSquare);
            const fileIdx = isFlipped ? 7 - colIdx : colIdx;
            const rankIdx = isFlipped ? rowIdx : 7 - rowIdx;
            const isLight = getSquareColor(fileIdx, rankIdx) === 'light';

            return (
              <SquareComponent
                key={square}
                boardTheme={boardTheme}
                moveColorTheme={moveColorTheme}
                showCoordinates={showCoordinates}
                showLegalMoves={showLegalMoves}
                animationsEnabled={animationsEnabled}
                square={square}
                piece={piece ? { type: piece.type as PieceType, color: piece.color as PieceColor } : null}
                isLight={isLight}
                isSelected={selectedSquare === square}
                isLegalMove={showLegalMoves && (legalMoves.includes(square) || dragLegalMoves.includes(square))}
                isLastMove={highlightLastMove && (lastMove?.from === square || lastMove?.to === square)}
                isCheck={highlightCheck && kingSquare === square}
                isPremove={premoveSquares?.has(square) ?? false}
                isDragSource={dragSource === square && isDragging.current}
                isDragOver={dragOverSquare === square}
                rankLabel={showCoordinates && colIdx === 0 ? ranks[rowIdx] : undefined}
                fileLabel={showCoordinates && rowIdx === 7 ? files[colIdx] : undefined}
                onPointerDown={handlePointerDown}
              />
            );
          }),
        )}
      </Box>

      {/* Promotion Dialog */}
      {promotionPending && (
        <PromotionDialog
          color={currentTurn}
          onSelect={handlePromotion}
          onCancel={handlePromotionCancel}
        />
      )}

      {/* Premove Promotion Dialog */}
      {premovePromotionPending && playerColor && (
        <PromotionDialog
          color={playerColor}
          onSelect={handlePremovePromotion}
          onCancel={handlePremovePromotionCancel}
        />
      )}

      {activePendingMoveConfirmation && (
        <MoveConfirmationDialog
          from={activePendingMoveConfirmation.from}
          to={activePendingMoveConfirmation.to}
          promotion={activePendingMoveConfirmation.promotion}
          onConfirm={handleConfirmPendingMove}
          onCancel={handleCancelPendingMove}
        />
      )}

      {/* Floating drag piece – centered on cursor */}
      {cursorPos && dragPiece && (
        <DragPieceOverlay piece={dragPiece} cursorPos={cursorPos} squareSize={squareSize} />
      )}
    </Box>
  );
};

export default ChessBoard;
