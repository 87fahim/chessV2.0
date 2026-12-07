import type { Page } from '@playwright/test';

export interface MockEngineResult {
  bestMove: string;
  evaluation?: string;
  depth?: number;
  pv?: string;
}

export async function mockEngineAnalyze(page: Page, result: MockEngineResult) {
  const payloads: unknown[] = [];

  await page.route('**/api/engine/analyze', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.fallback();
      return;
    }

    payloads.push(route.request().postDataJSON());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          bestMove: result.bestMove,
          evaluation: result.evaluation ?? '+0.20',
          depth: result.depth ?? 8,
          pv: result.pv ?? result.bestMove,
        },
      }),
    });
  });

  return {
    payloads,
  };
}
