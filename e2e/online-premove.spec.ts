import { expect, test, type Page } from '@playwright/test';
import {
  clickSquare,
  dragSquareToSquare,
  expectNoPremoves,
  expectPieceOnSquare,
  expectPremoveSquares,
  expectTurn,
} from './boardHelpers';
import { expectOnlineSocketConnected, openMatchedOnlineGame } from './onlineHelpers';
import type { QueuedGameMove } from './socketFrames';

const STARTING_TURN: 'w' = 'w';
const AFTER_E4_E5_TURN: 'w' = 'w';

async function expectStartingPosition(whitePage: Page, blackPage: Page) {
  await expectOnlineSocketConnected(whitePage);
  await expectOnlineSocketConnected(blackPage);
  await expectTurn(whitePage, STARTING_TURN);
  await expectTurn(blackPage, STARTING_TURN);
  await expect(whitePage.getByTestId('move-list')).toContainText('No moves yet');
  await expect(blackPage.getByTestId('move-list')).toContainText('No moves yet');
  await expectPieceOnSquare(blackPage, 'e7', 'bp');
  await expectPieceOnSquare(blackPage, 'e5', null);
  await expectPieceOnSquare(whitePage, 'e2', 'wp');
  await expectPieceOnSquare(whitePage, 'e4', null);
}

async function expectQueuedBlackE5(
  whitePage: Page,
  blackPage: Page,
  blackSentMoves: QueuedGameMove[],
) {
  await expectPremoveSquares(blackPage, ['e7', 'e5']);
  await expectNoPremoves(whitePage);
  await expectPieceOnSquare(blackPage, 'e7', 'bp');
  await expectPieceOnSquare(blackPage, 'e5', null);
  await expectPieceOnSquare(whitePage, 'e2', 'wp');
  await expectPieceOnSquare(whitePage, 'e4', null);
  await expectTurn(whitePage, STARTING_TURN);
  await expectTurn(blackPage, STARTING_TURN);
  await expect(whitePage.getByTestId('move-list')).toContainText('No moves yet');
  expect(blackSentMoves).toEqual([]);
}

async function playWhiteE4AndExpectBlackE5Submitted(
  whitePage: Page,
  blackPage: Page,
  whiteSentMoves: QueuedGameMove[],
  blackSentMoves: QueuedGameMove[],
) {
  await expectOnlineSocketConnected(whitePage);
  await expectOnlineSocketConnected(blackPage);
  await clickSquare(whitePage, 'e2');
  await clickSquare(whitePage, 'e4');

  await expect.poll(() => [...whiteSentMoves]).toEqual([{ from: 'e2', to: 'e4' }]);
  await expect.poll(() => [...blackSentMoves]).toEqual([{ from: 'e7', to: 'e5' }]);

  for (const page of [whitePage, blackPage]) {
    await expectPieceOnSquare(page, 'e4', 'wp');
    await expectPieceOnSquare(page, 'e5', 'bp');
    await expectPieceOnSquare(page, 'e2', null);
    await expectPieceOnSquare(page, 'e7', null);
    await expectTurn(page, AFTER_E4_E5_TURN);
    await expect(page.getByTestId('move-list')).toContainText('e4');
    await expect(page.getByTestId('move-list')).toContainText('e5');
    await expectNoPremoves(page);
  }

  expect(blackSentMoves.filter((move) => move.from === 'e7' && move.to === 'e5')).toHaveLength(1);
}

test.describe('Online Play premove', () => {
  test.describe.configure({ mode: 'serial' });

  test('queues a click premove on the opponent turn and submits it once', async ({ browser }) => {
    test.setTimeout(90_000);
    const game = await openMatchedOnlineGame(browser);

    try {
      await expectStartingPosition(game.whitePage, game.blackPage);
      await clickSquare(game.blackPage, 'e7');
      await clickSquare(game.blackPage, 'e5');
      await expectQueuedBlackE5(game.whitePage, game.blackPage, game.blackSentMoves);
      await playWhiteE4AndExpectBlackE5Submitted(
        game.whitePage,
        game.blackPage,
        game.whiteSentMoves,
        game.blackSentMoves,
      );
    } catch (error) {
      await game.whitePage.screenshot({ path: 'test-results/online-premove-click-white.png', fullPage: true }).catch(() => {});
      await game.blackPage.screenshot({ path: 'test-results/online-premove-click-black.png', fullPage: true }).catch(() => {});
      throw error;
    } finally {
      await game.whiteContext.close().catch(() => {});
      await game.blackContext.close().catch(() => {});
    }
  });

  test('queues a drag premove on the opponent turn and submits it once', async ({ browser }) => {
    test.setTimeout(90_000);
    const game = await openMatchedOnlineGame(browser);

    try {
      await expectStartingPosition(game.whitePage, game.blackPage);
      await dragSquareToSquare(game.blackPage, 'e7', 'e5');
      await expectQueuedBlackE5(game.whitePage, game.blackPage, game.blackSentMoves);
      await playWhiteE4AndExpectBlackE5Submitted(
        game.whitePage,
        game.blackPage,
        game.whiteSentMoves,
        game.blackSentMoves,
      );
    } catch (error) {
      await game.whitePage.screenshot({ path: 'test-results/online-premove-drag-white.png', fullPage: true }).catch(() => {});
      await game.blackPage.screenshot({ path: 'test-results/online-premove-drag-black.png', fullPage: true }).catch(() => {});
      throw error;
    } finally {
      await game.whiteContext.close().catch(() => {});
      await game.blackContext.close().catch(() => {});
    }
  });
});
