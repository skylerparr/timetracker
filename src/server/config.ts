import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

export const config = {
  port: Number(process.env.PORT ?? 4050),
  host: process.env.HOST ?? '0.0.0.0',
  dbPath: process.env.DB_PATH ?? `${root}data/timetracker.db`,
  isProduction: process.env.NODE_ENV === 'production',
  clientDist: `${root}dist/client`,
  version: process.env.npm_package_version ?? '0.1.0',
};
