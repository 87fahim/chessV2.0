import { describe, expect, it } from 'vitest';
import { getBoardSquares, squareFromPoint } from './boardUtils';

const SIZE = 80;

function pointForCell(col: number, row: number) {
  return {
    x: col * SIZE + SIZE / 2,
    y: row * SIZE + SIZE / 2,
  };
}

describe('squareFromPoint', () => {
  it('maps the top-left cell to a8 when White is at the bottom', () => {
    const squares = getBoardSquares(false);
    const { x, y } = pointForCell(0, 0);
    expect(squareFromPoint(squares, { left: 0, top: 0 }, SIZE, x, y)).toBe('a8');
  });

  it('maps the bottom-left cell to a1 when White is at the bottom', () => {
    const squares = getBoardSquares(false);
    const { x, y } = pointForCell(0, 7);
    expect(squareFromPoint(squares, { left: 0, top: 0 }, SIZE, x, y)).toBe('a1');
  });

  it('maps the top-left cell to h1 when the board is flipped', () => {
    const squares = getBoardSquares(true);
    const { x, y } = pointForCell(0, 0);
    expect(squareFromPoint(squares, { left: 0, top: 0 }, SIZE, x, y)).toBe('h1');
  });

  it('maps the bottom-left cell to h8 when the board is flipped', () => {
    const squares = getBoardSquares(true);
    const { x, y } = pointForCell(0, 7);
    expect(squareFromPoint(squares, { left: 0, top: 0 }, SIZE, x, y)).toBe('h8');
  });

  it('returns null outside the board', () => {
    const squares = getBoardSquares(false);
    expect(squareFromPoint(squares, { left: 0, top: 0 }, SIZE, -1, 10)).toBeNull();
  });
});
