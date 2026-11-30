import { existsSync } from 'node:fs';
import Fastify, { type FastifyServerOptions } from 'fastify';
import websocket from '@fastify/websocket';
import fastifyStatic from '@fastify/static';
import type { Database } from 'better-sqlite3';
import { RPC_PREFIX } from '@shared/rpc';
import { config } from './config';
import { openDatabase } from './db/connection';
import { docsPlugin } from './docs/plugin';
import { handlers } from './rpc/handlers';
import { rpcRouter } from './rpc/router';
import { createContext } from './services/context';
import { createServices } from './services';
import { Broadcaster } from './ws/broadcaster';
import { wsHub } from './ws/hub';

export interface AppOptions {
  /** SQLite file path, or ':memory:'. Defaults to config.dbPath. */
  dbPath?: string;
  /** Injectable clock (epoch ms) for tests. */
  clock?: () => number;
  logger?: FastifyServerOptions['logger'];
  /** Serve the built frontend from dist/client (production). */
  serveClient?: boolean;
  heartbeatMs?: number;
}

export async function buildApp(opts: AppOptions = {}) {
  const db: Database = openDatabase(opts.dbPath ?? config.dbPath);
  const clock = opts.clock ?? Date.now;
  const broadcaster = new Broadcaster();
  const services = createServices(createContext(db, broadcaster, clock));

  const app = Fastify({ logger: opts.logger ?? false });
  app.addHook('onClose', async () => db.close());

  await app.register(websocket);
  await app.register(wsHub, { broadcaster, clock, heartbeatMs: opts.heartbeatMs });
  await app.register(rpcRouter, {
    prefix: RPC_PREFIX,
    handlers,
    context: { services, version: config.version, clock },
  });
  await app.register(docsPlugin);

  if (opts.serveClient && existsSync(config.clientDist)) {
    await app.register(fastifyStatic, { root: config.clientDist, wildcard: false });
    // SPA fallback: unknown GET routes return index.html.
    app.setNotFoundHandler((req, reply) =>
      req.method === 'GET' ? reply.sendFile('index.html') : reply.status(404).send({ error: 'Not found' }),
    );
  }

  return { app, db, services, broadcaster };
}

export type App = Awaited<ReturnType<typeof buildApp>>;
