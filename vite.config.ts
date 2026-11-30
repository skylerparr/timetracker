import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const API_PORT = Number(process.env.PORT ?? 4050);
const WEB_PORT = 4060;
const target = `http://localhost:${API_PORT}`;

export const aliases = {
  '@shared': r('./src/shared'),
  '@server': r('./src/server'),
  '@client': r('./src/client'),
};

export default defineConfig({
  root: r('./src/client'),
  plugins: [react()],
  resolve: { alias: aliases },
  server: {
    port: WEB_PORT,
    strictPort: true,
    host: true,
    proxy: {
      '/rpc': { target, changeOrigin: true },
      '/docs': { target, changeOrigin: true },
      '/ws': { target: `ws://localhost:${API_PORT}`, ws: true },
    },
  },
  build: {
    outDir: r('./dist/client'),
    emptyOutDir: true,
  },
});
