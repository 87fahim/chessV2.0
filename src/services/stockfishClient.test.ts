import { describe, expect, it } from 'vitest';
import {
  computerAnalyzeOptions,
  COMPUTER_ENGINE_PRESETS,
  parseEngineAnalyzeResponse,
} from './stockfishClient';

describe('parseEngineAnalyzeResponse', () => {
  it('reads a wrapped API envelope', () => {
    expect(parseEngineAnalyzeResponse({
      data: { bestMove: 'e2e4', evaluation: '+0.30', depth: 12, pv: 'e2e4 e7e5' },
    })).toEqual({
      bestMove: 'e2e4',
      ponder: undefined,
      evaluation: '+0.30',
      pv: 'e2e4 e7e5',
      depth: 12,
    });
  });

  it('reads a flat engine payload', () => {
    expect(parseEngineAnalyzeResponse({
      bestMove: 'g1f3',
      depth: 8,
    })).toEqual({
      bestMove: 'g1f3',
      ponder: undefined,
      evaluation: undefined,
      pv: undefined,
      depth: 8,
    });
  });

  it('rejects a payload with no best move', () => {
    expect(() => parseEngineAnalyzeResponse({ data: { depth: 1 } })).toThrow(
      'Backend engine returned no best move',
    );
  });
});

describe('computerAnalyzeOptions', () => {
  it('keeps VS Computer search settings next to the think delay', () => {
    expect(COMPUTER_ENGINE_PRESETS.easy.delayMs).toBe(300);
    expect(computerAnalyzeOptions('medium')).toEqual({
      difficulty: 'medium',
      searchMode: 'time',
      searchDepth: 12,
      moveTimeMs: 700,
    });
  });
});
