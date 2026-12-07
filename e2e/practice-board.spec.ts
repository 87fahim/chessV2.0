import { expect, test } from '@playwright/test';
import { dragSquareToSquare, expectOrientation, expectPieceOnSquare } from './boardHelpers';

test.describe('Practice board', () => {
  test('moves a pawn from e2 to e4 by click', async ({ page }) => {
    await page.goto('/practice');
    const board = page.getByTestId('chess-board');
    await expect(board).toBeVisible();
    await expect(board).toHaveAttribute('data-mode', 'practice');

    await expectPieceOnSquare(page, 'e2', 'wp');
    await expectPieceOnSquare(page, 'e4', null);

    await board.locator('[data-square="e2"]').click();
    await board.locator('[data-square="e4"]').click();

    await expectPieceOnSquare(page, 'e2', null);
    await expectPieceOnSquare(page, 'e4', 'wp');
  });

  test('drags a pawn from e2 to e4', async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    try {
      await page.goto('/practice');
      const board = page.getByTestId('chess-board');
      await expect(board).toBeVisible();
      await expect(board).toHaveAttribute('data-mode', 'practice');
      await expect(board).toHaveAttribute('data-orientation', 'white');

      await expectPieceOnSquare(page, 'e2', 'wp');
      await expectPieceOnSquare(page, 'e4', null);

      await dragSquareToSquare(page, 'e2', 'e4');

      await expectPieceOnSquare(page, 'e2', null);
      await expectPieceOnSquare(page, 'e4', 'wp');
    } finally {
      await context.close();
    }
  });

  test('Flip Board changes displayed square orientation', async ({ page }) => {
    await page.goto('/practice');
    await expectOrientation(page, 'white');

    await page.getByRole('button', { name: 'Flip board' }).click();

    await expectOrientation(page, 'black');
  });
});
