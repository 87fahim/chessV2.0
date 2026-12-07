import { createServer } from 'vite';

function isAddrInUse(error) {
  if (!error) return false;
  if (typeof error === 'object' && error.code === 'EADDRINUSE') return true;
  return /already in use/i.test(String(error.message ?? error));
}

const port = Number.parseInt(process.env.E2E_CLIENT_PORT || '5174', 10);

let shutdown = async () => {};

async function startVite() {
  let lastError;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const server = await createServer({
      plugins: [
        {
          name: 'e2e-shutdown',
          configureServer(srv) {
            srv.middlewares.use((req, res, next) => {
              if (req.url === '/__e2e__/shutdown' && req.method === 'POST') {
                const expected = process.env.E2E_SHUTDOWN_TOKEN;
                if (!expected || req.headers['x-e2e-shutdown-token'] !== expected) {
                  res.statusCode = 403;
                  res.end('forbidden');
                  return;
                }
                res.statusCode = 200;
                res.end('ok');
                res.on('finish', () => {
                  setImmediate(() => {
                    void shutdown('http');
                  });
                });
                return;
              }
              next();
            });
          },
        },
      ],
      server: {
        host: 'localhost',
        port,
        strictPort: true,
      },
    });
    try {
      await server.listen();
      server.printUrls();
      return server;
    } catch (error) {
      lastError = error;
      await server.close().catch(() => {});
      if (!isAddrInUse(error)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
  throw lastError;
}

const server = await startVite();
console.log(`Playwright Vite listening on http://localhost:${port}`);

let stopping = false;
shutdown = async function shutdownImpl(signal = 'http') {
  if (stopping) return;
  stopping = true;
  console.log(`Playwright Vite shutting down (${signal})`);
  const forceExit = setTimeout(() => process.exit(0), 5_000);
  forceExit.unref();
  try {
    await server.close();
    console.log('Playwright Vite stopped');
  } finally {
    process.exit(0);
  }
};

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
