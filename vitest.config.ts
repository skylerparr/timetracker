import { defineConfig } from 'vitest/config';
import { aliases } from './vite.config';

export default defineConfig({
  resolve: { alias: aliases },
  test: {
    root: '.',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    pool: 'forks',
    // First app boot in a worker loads Fastify + Swagger UI; slow disks need headroom.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
