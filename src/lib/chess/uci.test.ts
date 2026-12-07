import { describe, expect, it } from 'vitest';
import { parseUciMove } from './uci';

describe('parseUciMove', () => {
  it('parses a quiet move', () => {
    expect(parseUciMove('e2e4')).toEqual({ from: 'e2', to: 'e4', promotion: undefined });
  });

  it('parses a promotion', () => {
    expect(parseUciMove('e7e8q')).toEqual({ from: 'e7', to: 'e8', promotion: 'q' });
  });
});
