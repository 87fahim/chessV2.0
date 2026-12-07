import { expect, type Locator, type Page } from '@playwright/test';

export async function boardContext(board: Locator) {
  const mode = (await board.getAttribute('data-mode')) ?? 'unknown';
  const orientation = (await board.getAttribute('data-orientation')) ?? 'unknown';
  return { mode, orientation };
}

function mismatch(details: {
  mode: string;
  orientation: string;
  square?: string;
  expected: string;
  actual: string;
}) {
  const square = details.square ? ` square=${details.square}` : '';
  return `board mode=${details.mode} orientation=${details.orientation}${square}: expected ${details.expected}, actual ${details.actual}`;
}

export async function expectPieceOnSquare(
  page: Page,
  square: string,
  piece: string | null,
) {
  const board = page.getByTestId('chess-board');
  await expect(board).toBeVisible();
  const { mode, orientation } = await boardContext(board);
  const cell = board.locator(`[data-square="${square}"]`);
  await expect(cell, mismatch({
    mode,
    orientation,
    square,
    expected: 'visible square',
    actual: 'missing square',
  })).toBeVisible();

  if (piece) {
    await expect(
      cell.locator(`img[alt="${piece}"]`),
      mismatch({
        mode,
        orientation,
        square,
        expected: piece,
        actual: 'empty or different piece',
      }),
    ).toBeVisible();
    return;
  }

  await expect(
    cell.locator('img'),
    mismatch({
      mode,
      orientation,
      square,
      expected: 'empty',
      actual: 'occupied',
    }),
  ).toHaveCount(0);
}

export async function dragSquareToSquare(page: Page, from: string, to: string) {
  const board = page.getByTestId('chess-board');
  await expect(board).toBeVisible();
  const { mode, orientation } = await boardContext(board);
  const fromCell = board.locator(`[data-square="${from}"]`);
  const toCell = board.locator(`[data-square="${to}"]`);
  const fromBox = await fromCell.boundingBox();
  const toBox = await toCell.boundingBox();

  if (!fromBox || !toBox) {
    throw new Error(mismatch({
      mode,
      orientation,
      expected: `bounding boxes for ${from} → ${to}`,
      actual: `${from}=${fromBox ? 'ok' : 'missing'} ${to}=${toBox ? 'ok' : 'missing'}`,
    }));
  }

  await fromCell.hover();
  await page.mouse.down();
  await page.mouse.move(toBox.x + toBox.width / 2, toBox.y + toBox.height / 2, { steps: 12 });
  await page.mouse.up();
}

export async function expectOrientation(page: Page, orientation: 'white' | 'black') {
  const board = page.getByTestId('chess-board');
  await expect(board).toBeVisible();
  const { mode, orientation: actual } = await boardContext(board);
  await expect(
    board,
    mismatch({
      mode,
      orientation: actual,
      expected: `${orientation} at bottom`,
      actual: `${actual} at bottom`,
    }),
  ).toHaveAttribute('data-orientation', orientation);

  const a1 = board.locator('[data-square="a1"]');
  const a8 = board.locator('[data-square="a8"]');
  const a1Box = await a1.boundingBox();
  const a8Box = await a8.boundingBox();
  if (!a1Box || !a8Box) {
    throw new Error(mismatch({
      mode,
      orientation: actual,
      expected: 'a1 and a8 bounding boxes',
      actual: `a1=${a1Box ? 'ok' : 'missing'} a8=${a8Box ? 'ok' : 'missing'}`,
    }));
  }

  if (orientation === 'white') {
    expect(
      a8Box.y,
      mismatch({
        mode,
        orientation: actual,
        expected: 'a8 above a1',
        actual: `a8.y=${a8Box.y} a1.y=${a1Box.y}`,
      }),
    ).toBeLessThan(a1Box.y);
    return;
  }

  expect(
    a1Box.y,
    mismatch({
      mode,
      orientation: actual,
      expected: 'a1 above a8',
      actual: `a1.y=${a1Box.y} a8.y=${a8Box.y}`,
    }),
  ).toBeLessThan(a8Box.y);
}

export async function expectTurn(page: Page, turn: 'w' | 'b') {
  const board = page.getByTestId('chess-board');
  await expect(board).toHaveAttribute('data-turn', turn);
}

export async function expectPremoveSquares(page: Page, squares: string[]) {
  const board = page.getByTestId('chess-board');
  await expect(board).toBeVisible();
  for (const square of squares) {
    await expect(board.locator(`[data-square="${square}"]`)).toHaveAttribute('data-premove', 'true');
  }
}

export async function expectNoPremoves(page: Page) {
  const board = page.getByTestId('chess-board');
  await expect(board.locator('[data-premove="true"]')).toHaveCount(0);
}

export async function clickSquare(page: Page, square: string) {
  const board = page.getByTestId('chess-board');
  await expect(board).toBeVisible();
  await board.locator(`[data-square="${square}"]`).click();
}
