/**
 * Isolated Playwright backend: MongoMemoryServer + the same Express/Socket.IO
 * harness used by server integration tests.
 */
process.env.APP_ENV = process.env.APP_ENV || 'development';
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5174';
process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/chessv2-e2e';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-access-secret';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
process.env.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

const port = Number.parseInt(process.env.E2E_BACKEND_PORT || '3011', 10);

const { createIntegrationTestServer } = await import('../helpers/testServer.js');

function isAddrInUse(error: unknown) {
  if (!error) return false;
  if (typeof error === 'object' && 'code' in error && (error as { code?: string }).code === 'EADDRINUSE') {
    return true;
  }
  return /already in use/i.test(String(error instanceof Error ? error.message : error));
}

async function startBackend() {
  let lastError: unknown;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      return await createIntegrationTestServer({
        host: '127.0.0.1',
        port,
        allowTestShutdown: true,
      });
    } catch (error) {
      lastError = error;
      if (!isAddrInUse(error)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
  throw lastError;
}

const server = await startBackend();
console.log(`Playwright backend listening on ${server.baseUrl}`);

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`Playwright backend shutting down (${signal})`);
  const forceExit = setTimeout(() => {
    console.error('Playwright backend stop timed out');
    process.exit(1);
  }, 5_000);
  forceExit.unref();
  try {
    await server.stop();
    console.log('Playwright backend stopped');
  } catch (error) {
    console.error('Playwright backend stop failed', error);
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

await new Promise(() => {});
