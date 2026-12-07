/**
 * Client engine API. Analysis and VS Computer both call this instead of
 * depending on each other's feature folders.
 */

import type { Difficulty } from '../types/game';

const backendAnalyzeUrl = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/engine/analyze`
  : '/api/engine/analyze';

export interface AnalysisResult {
  bestMove: string;
  ponder?: string;
  evaluation?: string;
  pv?: string;
  depth: number;
}

export interface AnalyzeOptions {
  difficulty: Difficulty;
  searchMode: 'depth' | 'time';
  searchDepth: number;
  moveTimeMs: number;
}

export interface ComputerEnginePreset {
  delayMs: number;
  searchDepth: number;
  moveTimeMs: number;
}

/** Think delay and search caps for VS Computer. Add a difficulty here only. */
export const COMPUTER_ENGINE_PRESETS: Record<Difficulty, ComputerEnginePreset> = {
  easy: { delayMs: 300, searchDepth: 8, moveTimeMs: 250 },
  medium: { delayMs: 600, searchDepth: 12, moveTimeMs: 700 },
  hard: { delayMs: 900, searchDepth: 16, moveTimeMs: 1200 },
};

export function computerAnalyzeOptions(difficulty: Difficulty): AnalyzeOptions {
  const preset = COMPUTER_ENGINE_PRESETS[difficulty];
  return {
    difficulty,
    searchMode: 'time',
    searchDepth: preset.searchDepth,
    moveTimeMs: preset.moveTimeMs,
  };
}

export function parseEngineAnalyzeResponse(json: unknown): AnalysisResult {
  const envelope = json as { data?: Partial<AnalysisResult> } | Partial<AnalysisResult> | null | undefined;
  const data = (
    envelope && typeof envelope === 'object' && 'data' in envelope
      ? envelope.data
      : envelope
  ) as Partial<AnalysisResult> | undefined;

  if (!data?.bestMove) {
    throw new Error('Backend engine returned no best move');
  }

  return {
    bestMove: data.bestMove,
    ponder: data.ponder,
    evaluation: data.evaluation,
    pv: data.pv,
    depth: data.depth ?? 0,
  };
}

class StockfishService {
  async init(): Promise<void> {
    return Promise.resolve();
  }

  private async analyzeViaBackend(fen: string, options: AnalyzeOptions, signal?: AbortSignal): Promise<AnalysisResult> {
    const timeoutMs = options.searchMode === 'depth'
      ? Math.max(30000, options.searchDepth * 10000) + 15000
      : options.moveTimeMs + 15000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const onExternalAbort = () => controller.abort();
    signal?.addEventListener('abort', onExternalAbort);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const token = localStorage.getItem('accessToken');
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch(backendAnalyzeUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fen,
          options,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Backend engine endpoint failed: ${response.status}`);
      }

      return parseEngineAnalyzeResponse(await response.json());
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  async analyze(fen: string, options: AnalyzeOptions, signal?: AbortSignal): Promise<AnalysisResult> {
    try {
      return await this.analyzeViaBackend(fen, options, signal);
    } catch (backendError) {
      const reason = backendError instanceof Error ? backendError.message : 'Unknown backend failure';
      throw new Error(
        `Backend engine is unavailable. Ensure the server is running and Stockfish is configured. Reason: ${reason}`,
      );
    }
  }

  destroy() {
    // No frontend worker resources to release in backend-only mode.
  }
}

let instance: StockfishService | null = null;

export function getStockfishService(): StockfishService {
  if (!instance) {
    instance = new StockfishService();
  }
  return instance;
}
