import { useCallback, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Difficulty } from '../../types/game';
import type { AnalysisSettings } from './boardEditorTypes';
import {
  normalizeAnalysisError,
  validateSearchSettings,
  type StoredAnalysisResult,
} from './boardEditorDefaults';
import { parseUciMove } from '../../lib/chess/uci';
import {
  getStockfishService,
  type AnalysisResult,
  type AnalyzeOptions,
} from '../../services/stockfishClient';

export type AnalyzePositionFn = (
  fen: string,
  options: AnalyzeOptions,
  signal: AbortSignal,
) => Promise<AnalysisResult>;

const defaultAnalyze: AnalyzePositionFn = (fen, options, signal) =>
  getStockfishService().analyze(fen, options, signal);

export interface UseFindNextMoveArgs {
  fen: string;
  canAnalyze: boolean;
  difficulty: Difficulty;
  analysisSettings: AnalysisSettings;
  analyze?: AnalyzePositionFn;
}

/**
 * Owns Find Next Move request lifecycle: validation gate, in-flight abort,
 * and ignoring results that no longer match the current position.
 */
export function useFindNextMove({
  fen,
  canAnalyze,
  difficulty,
  analysisSettings,
  analyze = defaultAnalyze,
}: UseFindNextMoveArgs) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<StoredAnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [highlightSquares, setHighlightSquares] = useState<{ from: string; to: string } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const fenRef = useRef(fen);
  fenRef.current = fen;
  const [watchedFen, setWatchedFen] = useState(fen);

  if (watchedFen !== fen) {
    setWatchedFen(fen);
    setIsAnalyzing(false);
    requestIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }

  const clearResult = useCallback(() => {
    setAnalysisResult(null);
    setAnalysisError(null);
    setHighlightSquares(null);
  }, []);

  const cancelAnalysis = useCallback(() => {
    requestIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsAnalyzing(false);
    setAnalysisError(null);
  }, []);

  const findBestMove = useCallback(async () => {
    if (!canAnalyze || isAnalyzing) return false;

    const settingsError = validateSearchSettings(analysisSettings);
    if (settingsError) {
      setAnalysisError(settingsError);
      return false;
    }

    const analyzedFen = fen;
    const controller = new AbortController();
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    abortControllerRef.current?.abort();
    abortControllerRef.current = controller;

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisResult(null);
    setHighlightSquares(null);

    try {
      const result = await analyze(analyzedFen, {
        difficulty,
        searchMode: analysisSettings.searchMode,
        searchDepth: analysisSettings.searchDepth,
        moveTimeMs: analysisSettings.moveTimeMs,
      }, controller.signal);

      if (requestId !== requestIdRef.current || fenRef.current !== analyzedFen) {
        return false;
      }

      if (!result.bestMove || result.bestMove === '(none)') {
        setAnalysisResult(null);
        setAnalysisError('No legal moves available');
      } else {
        let san: string | undefined;
        try {
          const game = new Chess(analyzedFen);
          const { from, to, promotion } = parseUciMove(result.bestMove);
          const move = game.move({ from, to, promotion });
          san = move?.san;
        } catch { /* SAN conversion can fail for non-standard positions */ }

        setAnalysisResult({ ...result, san, analyzedFen });
        const { from, to } = parseUciMove(result.bestMove);
        setHighlightSquares(analysisSettings.highlightSuggestedMove ? { from, to } : null);
      }
      return true;
    } catch (err) {
      if (requestId !== requestIdRef.current || fenRef.current !== analyzedFen) {
        return false;
      }
      if (controller.signal.aborted) {
        setAnalysisError(null);
      } else {
        setAnalysisError(normalizeAnalysisError(err));
      }
      return false;
    } finally {
      if (requestId === requestIdRef.current) {
        setIsAnalyzing(false);
        abortControllerRef.current = null;
      }
    }
  }, [analyze, analysisSettings, canAnalyze, difficulty, fen, isAnalyzing]);

  return {
    isAnalyzing,
    analysisResult,
    analysisError,
    highlightSquares,
    setHighlightSquares,
    findBestMove,
    cancelAnalysis,
    clearResult,
  };
}
