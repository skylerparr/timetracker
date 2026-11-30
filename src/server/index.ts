import { buildApp } from './app';
import { config } from './config';

const { app } = await buildApp({
  logger: { level: process.env.LOG_LEVEL ?? 'info' },
  serveClient: config.isProduction,
});

const shutdown = async (signal: string) => {
  app.log.info(`${signal} received, shutting down`);
  await app.close();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await app.listen({ port: config.port, host: config.host });
  app.log.info(`RPC:       http://localhost:${config.port}/rpc/<method>`);
  app.log.info(`WebSocket: ws://localhost:${config.port}/ws`);
  app.log.info(`API docs:  http://localhost:${config.port}/docs`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
