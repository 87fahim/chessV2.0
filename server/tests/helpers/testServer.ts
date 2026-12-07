import http from 'node:http';
import type { AddressInfo } from 'node:net';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request, {
  type SuperAgentTest,
  type SuperTest,
  type Test,
} from 'supertest';
import { Server as SocketIOServer } from 'socket.io';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import app from '../../src/app.js';
import { connectedUsers, initializeSocketIO, shutdownSocketIO } from '../../src/sockets/index.js';

export interface IntegrationTestServer {
  baseUrl: string;
  request: SuperTest<Test>;
  createAgent: () => SuperAgentTest;
  createSocket: (token: string) => Socket;
  resetDatabase: () => Promise<void>;
  stop: () => Promise<void>;
}

export async function createIntegrationTestServer(options?: {
  host?: string;
  port?: number;
  allowTestShutdown?: boolean;
}): Promise<IntegrationTestServer> {
  const host = options?.host ?? '127.0.0.1';
  const mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  let serverApi: IntegrationTestServer | undefined;
  const httpServer = http.createServer((req, res) => {
    if (
      options?.allowTestShutdown
      && req.method === 'POST'
      && (req.url ?? '').split('?')[0] === '/__e2e__/shutdown'
    ) {
      const expected = process.env.E2E_SHUTDOWN_TOKEN;
      const provided = req.headers['x-e2e-shutdown-token'];
      if (!expected || provided !== expected) {
        res.writeHead(403, { 'content-type': 'text/plain' });
        res.end('forbidden');
        return;
      }
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('ok');
      res.on('finish', () => {
        setImmediate(() => {
          process.emit('SIGTERM');
        });
      });
      return;
    }
    app(req, res);
  });
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.APP_ENV === 'development'
        ? /^http:\/\/localhost:\d+$/
        : process.env.CLIENT_URL,
      credentials: true,
    },
    pingTimeout: 60_000,
    pingInterval: 25_000,
  });

  initializeSocketIO(io);

  try {
    await new Promise<void>((resolve, reject) => {
      const onError = (error: Error) => reject(error);
      httpServer.once('error', onError);
      httpServer.listen(options?.port ?? 0, host, () => {
        httpServer.off('error', onError);
        resolve();
      });
    });
  } catch (error) {
    shutdownSocketIO();
    io.close();
    httpServer.closeAllConnections();
    await mongoose.disconnect().catch(() => {});
    await mongoServer.stop({ doCleanup: true, force: true }).catch(() => {});
    throw error;
  }

  const { port } = httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  serverApi = {
    baseUrl,
    request: request(baseUrl),
    createAgent: () => request.agent(baseUrl),
    createSocket: (token: string) =>
      createSocketClient(baseUrl, {
        auth: { token },
        transports: ['websocket'],
        autoConnect: false,
        forceNew: true,
        reconnection: false,
      }),
    resetDatabase: async () => {
      connectedUsers.clear();
      await mongoose.connection.dropDatabase();
    },
    stop: async () => {
      connectedUsers.clear();
      shutdownSocketIO();
      io.close();
      httpServer.closeAllConnections();

      await new Promise<void>((resolve, reject) => {
        httpServer.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });

      await mongoose.disconnect();
      await mongoServer.stop({ doCleanup: true, force: true });
    },
  };
  return serverApi;
}