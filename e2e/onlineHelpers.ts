import { randomUUID } from 'node:crypto';
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { collectSentGameMoves, type QueuedGameMove } from './socketFrames';

export interface OnlineTestUser {
  username: string;
  email: string;
  password: string;
}

export function uniqueOnlineUser(prefix: string): OnlineTestUser {
  const unique = randomUUID().replace(/-/g, '').slice(0, 10);
  return {
    username: `${prefix}_${unique}`,
    email: `${prefix}_${unique}@example.com`,
    password: 'Password123!',
  };
}

export async function registerAndEnterApp(page: Page, user: OnlineTestUser) {
  const response = await page.request.post('/api/auth/register', { data: user });
  expect(response.status(), await response.text()).toBe(201);

  await page.goto('/login');
  const username = page.getByLabel('Username or Email');
  const password = page.getByLabel('Password');
  const signIn = page.getByRole('main').getByRole('button', { name: 'Sign In' });
  await expect(signIn).toBeEnabled({ timeout: 15_000 });
  await username.fill(user.username);
  await password.fill(user.password);
  await expect(username).toHaveValue(user.username);
  await expect(password).toHaveValue(user.password);

  const loginResponse = page.waitForResponse(
    (res) => res.url().includes('/api/auth/login') && res.request().method() === 'POST',
  );
  await signIn.click();
  expect((await loginResponse).ok()).toBeTruthy();
  await expect(page.getByRole('button', { name: 'Sign Out' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Online Play' })).toBeVisible();
}

export async function joinOnlineQueue(
  page: Page,
  options: { color: 'white' | 'black'; timeControl?: string },
) {
  await page.getByRole('button', { name: 'Online Play' }).click();
  await expect(page).toHaveURL(/\/online/);
  await expect(page.getByRole('button', { name: 'Find Match' })).toBeEnabled({ timeout: 20_000 });

  const timeControl = options.timeControl ?? '1 min';
  const timeButton = page.getByRole('button', { name: timeControl, exact: true });
  await timeButton.click();
  await expect(timeButton).toHaveAttribute('aria-pressed', 'true');

  const colorButton = page.getByRole('button', {
    name: options.color === 'white' ? /White/ : /Black/,
  });
  await colorButton.click();
  await expect(colorButton).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Find Match' }).click();
}

export async function waitForOnlineBoard(page: Page, playerLabel: 'White' | 'Black') {
  const board = page.getByTestId('chess-board');
  await expect(board).toBeVisible({ timeout: 30_000 });
  await expect(board).toHaveAttribute('data-mode', 'online');
  await expect(board).toHaveAttribute('data-status', 'playing');
  await expect(board).toHaveAttribute(
    'data-orientation',
    playerLabel === 'White' ? 'white' : 'black',
  );
  // Curtain intercepts pointer events while it is fading out; do not require
  // seeing it, but wait until it is gone before interacting with the board.
  await expect(page.getByText(`Playing as ${playerLabel}`)).toBeHidden({ timeout: 15_000 });
  await expectOnlineSocketConnected(page);
}

export async function expectOnlineSocketConnected(page: Page) {
  await expect(page.getByText('Reconnecting...')).toHaveCount(0);
}

export interface MatchedOnlineGame {
  whiteContext: BrowserContext;
  blackContext: BrowserContext;
  whitePage: Page;
  blackPage: Page;
  whiteSentMoves: QueuedGameMove[];
  blackSentMoves: QueuedGameMove[];
}

export async function openMatchedOnlineGame(browser: Browser): Promise<MatchedOnlineGame> {
  const whiteUser = uniqueOnlineUser('wht');
  const blackUser = uniqueOnlineUser('blk');
  const whiteContext = await browser.newContext();
  const blackContext = await browser.newContext();
  const whitePage = await whiteContext.newPage();
  const blackPage = await blackContext.newPage();
  const whiteSentMoves = collectSentGameMoves(whitePage);
  const blackSentMoves = collectSentGameMoves(blackPage);

  try {
    await registerAndEnterApp(whitePage, whiteUser);
    await registerAndEnterApp(blackPage, blackUser);
    await joinOnlineQueue(whitePage, { color: 'white' });
    await expect(whitePage.getByText('Searching for opponent...')).toBeVisible({ timeout: 15_000 });
    await joinOnlineQueue(blackPage, { color: 'black' });
    await Promise.all([
      waitForOnlineBoard(whitePage, 'White'),
      waitForOnlineBoard(blackPage, 'Black'),
    ]);
  } catch (error) {
    await whiteContext.close().catch(() => {});
    await blackContext.close().catch(() => {});
    throw error;
  }

  return {
    whiteContext,
    blackContext,
    whitePage,
    blackPage,
    whiteSentMoves,
    blackSentMoves,
  };
}
