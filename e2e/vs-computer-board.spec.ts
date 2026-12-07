import { expect, test } from '@playwright/test';
import { expectPieceOnSquare } from './boardHelpers';
import { mockEngineAnalyze } from './engineMock';

test.describe('VS Computer board', () => {
  test('plays a player move through the gameplay adapter', async ({ page }) => {
    await mockEngineAnalyze(page, { bestMove: 'e7e5', evaluation: '+0.10', depth: 6 });

    await page.goto('/play');
    await page.getByRole('button', { name: /White/ }).click();
    await page.getByRole('button', { name: 'Easy' }).click();
    await page.getByRole('button', { name: 'Start Game' }).click();

    await expect(page.getByText('Playing as White')).toBeVisible();
    await expect(page.getByText('Playing as White')).toBeHidden({ timeout: 15_000 });

    const board = page.getByTestId('chess-board');
    await expect(board).toBeVisible();
    await expect(board).toHaveAttribute('data-mode', 'vs-computer');
    await expect(board).toHaveAttribute('data-orientation', 'white');

    await expectPieceOnSquare(page, 'e2', 'wp');
    await expectPieceOnSquare(page, 'e4', null);

    await board.locator('[data-square="e2"]').click();
    await board.locator('[data-square="e4"]').click();

    await expectPieceOnSquare(page, 'e2', null);
    await expectPieceOnSquare(page, 'e4', 'wp');
  });
});
