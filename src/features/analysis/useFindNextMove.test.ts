import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_ANALYSIS_SETTINGS } from './boardEditorDefaults';
import { useFindNextMove, type AnalyzePositionFn } from './useFindNextMove';
import type { AnalysisResult } from '../../services/stockfishClient';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_E4_FEN = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

function deferredAnalyze() {
  const deferreds: Array<{
    fen: string;
    resolve: (value: AnalysisResult) => void;
  }> = [];

  const analyze: AnalyzePositionFn = vi.fn((fen) => {
    return new Promise<AnalysisResult>((resolve) => {
      deferreds.push({ fen, resolve });
    });
  });

  return { analyze, deferreds };
}

describe('useFindNextMove', () => {
  it('starts analysis for a legal position and stores the successful result', async () => {
    const analyze = vi.fn().mockResolvedValue({
      bestMove: 'e2e4',
      evaluation: '+0.30',
      depth: 12,
      pv: 'e2e4 e7e5',
    });
    const { result } = renderHook(() =>
      useFindNextMove({
        fen: START_FEN,
        canAnalyze: true,
        difficulty: 'medium',
        analysisSettings: DEFAULT_ANALYSIS_SETTINGS,
        analyze,
      }),
    );

    await act(async () => {
      await result.current.findBestMove();
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(analyze.mock.calls[0][0]).toBe(START_FEN);
    expect(result.current.analysisResult?.bestMove).toBe('e2e4');
    expect(result.current.analysisResult?.san).toBe('e4');
    expect(result.current.highlightSquares).toEqual({ from: 'e2', to: 'e4' });
    expect(result.current.isAnalyzing).toBe(false);
  });

  it('does not start an analysis request for an unplayable position', async () => {
    const { analyze } = deferredAnalyze();
    const { result } = renderHook(() =>
      useFindNextMove({
        fen: START_FEN,
        canAnalyze: false,
        difficulty: 'medium',
        analysisSettings: DEFAULT_ANALYSIS_SETTINGS,
        analyze,
      }),
    );

    await act(async () => {
      await result.current.findBestMove();
    });

    expect(analyze).not.toHaveBeenCalled();
    expect(result.current.isAnalyzing).toBe(false);
    expect(result.current.analysisResult).toBeNull();
  });

  it('ignores a stale engine result after the position changes', async () => {
    const { analyze, deferreds } = deferredAnalyze();
    const { result, rerender } = renderHook(
      ({ fen }) =>
        useFindNextMove({
          fen,
          canAnalyze: true,
          difficulty: 'medium',
          analysisSettings: DEFAULT_ANALYSIS_SETTINGS,
          analyze,
        }),
      { initialProps: { fen: START_FEN } },
    );

    await act(async () => {
      void result.current.findBestMove();
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(result.current.isAnalyzing).toBe(true);

    rerender({ fen: AFTER_E4_FEN });
    expect(result.current.isAnalyzing).toBe(false);

    await act(async () => {
      deferreds[0].resolve({ bestMove: 'e2e4', depth: 8 });
    });

    expect(result.current.analysisResult).toBeNull();
    expect(result.current.highlightSquares).toBeNull();
    expect(result.current.isAnalyzing).toBe(false);
  });

  it('keeps the later request when responses arrive out of order', async () => {
    const { analyze, deferreds } = deferredAnalyze();
    const { result, rerender } = renderHook(
      ({ fen }) =>
        useFindNextMove({
          fen,
          canAnalyze: true,
          difficulty: 'medium',
          analysisSettings: DEFAULT_ANALYSIS_SETTINGS,
          analyze,
        }),
      { initialProps: { fen: START_FEN } },
    );

    await act(async () => {
      void result.current.findBestMove();
    });

    rerender({ fen: AFTER_E4_FEN });

    await act(async () => {
      void result.current.findBestMove();
    });

    expect(analyze).toHaveBeenCalledTimes(2);
    expect(deferreds[0].fen).toBe(START_FEN);
    expect(deferreds[1].fen).toBe(AFTER_E4_FEN);

    await act(async () => {
      deferreds[1].resolve({ bestMove: 'e7e5', depth: 12 });
      deferreds[0].resolve({ bestMove: 'e2e4', depth: 8 });
    });

    expect(result.current.analysisResult?.bestMove).toBe('e7e5');
    expect(result.current.analysisResult?.analyzedFen).toBe(AFTER_E4_FEN);
    expect(result.current.highlightSquares).toEqual({ from: 'e7', to: 'e5' });
  });
});
