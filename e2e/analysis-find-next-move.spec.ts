import { expect, test } from '@playwright/test';
import { mockEngineAnalyze } from './engineMock';

const BLACK_CHECKMATED_FEN =
  'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 5';
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test.describe('Find Next Move', () => {
  test('starts analysis for a legal position and shows a successful result', async ({ page }) => {
    const engine = await mockEngineAnalyze(page, {
      bestMove: 'e2e4',
      evaluation: '+0.30',
      depth: 12,
      pv: 'e2e4 e7e5',
    });

    await page.goto('/analysis');
    await page.getByRole('button', { name: 'Reset to starting position' }).click();
    await expect(page.getByRole('button', { name: 'Find Next Move' })).toBeEnabled();
    await page.getByRole('button', { name: 'Find Next Move' }).click();

    await expect.poll(() => engine.payloads.length).toBe(1);
    const body = engine.payloads[0] as { fen?: string };
    expect(body.fen).toBe(START_FEN);

    await expect(page.getByText('e2 → e4')).toBeVisible();
    await expect(page.getByText('e4', { exact: true })).toBeVisible();
    await expect(page.getByText('Eval:')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Find Next Move' })).toBeEnabled();
  });

  test('disables analysis and shows the reason for an illegal position', async ({ page }) => {
    await page.goto('/analysis');

    const fenInput = page.getByPlaceholder('Paste or edit FEN...');
    await expect(fenInput).toBeVisible();
    await fenInput.fill(BLACK_CHECKMATED_FEN);

    const reason = page.getByText('Black is already checkmated, so White cannot move');
    await expect(reason.first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Find Next Move' })).toBeDisabled();
  });
});
