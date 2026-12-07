const BACKEND = process.env.E2E_BACKEND_URL || 'http://127.0.0.1:3011';
const CLIENT = process.env.E2E_CLIENT_URL || 'http://localhost:5174';
const SHUTDOWN_TOKEN = process.env.E2E_SHUTDOWN_TOKEN || '';

async function requestShutdown(url: string) {
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'x-e2e-shutdown-token': SHUTDOWN_TOKEN },
      signal: AbortSignal.timeout(2_000),
    });
  } catch {
    // Already gone, or the process exited before the response flushed.
  }
}

export default async function globalTeardown() {
  await requestShutdown(`${BACKEND}/__e2e__/shutdown`);
  await requestShutdown(`${CLIENT}/__e2e__/shutdown`);
  await new Promise((resolve) => setTimeout(resolve, 500));
}
