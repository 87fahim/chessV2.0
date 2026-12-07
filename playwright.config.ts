import { randomUUID } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const configDir = path.dirname(fileURLToPath(import.meta.url));
const E2E_BACKEND = process.env.E2E_BACKEND_URL || 'http://127.0.0.1:3011';
const E2E_CLIENT = process.env.E2E_CLIENT_URL || 'http://localhost:5174';
process.env.E2E_SHUTDOWN_TOKEN = process.env.E2E_SHUTDOWN_TOKEN || randomUUID();
const E2E_SHUTDOWN_TOKEN = process.env.E2E_SHUTDOWN_TOKEN;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'list',
  globalTeardown: './e2e/global-teardown.ts',
  use: {
    baseURL: E2E_CLIENT,
    trace: 'on-first-retry',
    viewport: { width: 1600, height: 900 },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1600, height: 900 },
      },
    },
  ],
  webServer: [
    {
      command: 'node ./node_modules/tsx/dist/cli.mjs tests/e2e/startPlaywrightBackend.ts',
      cwd: path.join(configDir, 'server'),
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: 'pipe',
      wait: { stdout: /Playwright backend listening/ },
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
      env: {
        E2E_SHUTDOWN_TOKEN,
      },
    },
    {
      command: 'node ./e2e/startPlaywrightVite.mjs',
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: 'pipe',
      wait: { stdout: /Playwright Vite listening/ },
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
      env: {
        E2E_API_PROXY: E2E_BACKEND,
        VITE_API_URL: E2E_BACKEND,
        E2E_SHUTDOWN_TOKEN,
      },
    },
  ],
});
