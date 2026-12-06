import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const ROOT_DIR = import.meta.dirname;
const WEB_DIR = path.resolve(ROOT_DIR, './web');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ROOT_DIR, '');
  const apiOrigin =
    process.env.VITE_API_ORIGIN?.trim() ||
    env.VITE_API_ORIGIN?.trim() ||
    'http://127.0.0.1:4000';
  const host = process.env.VITE_HOST?.trim() || env.VITE_HOST?.trim() || '127.0.0.1';
  const port = Number(process.env.VITE_PORT || env.VITE_PORT) || 5173;
  const usePolling =
    process.env.VITE_USE_POLLING === '1' ||
    process.env.CHOKIDAR_USEPOLLING === 'true' ||
    process.env.CHOKIDAR_USEPOLLING === '1';
  const hmrClientPortRaw = process.env.VITE_HMR_CLIENT_PORT || env.VITE_HMR_CLIENT_PORT;
  const hmrClientPort = hmrClientPortRaw ? Number(hmrClientPortRaw) : undefined;

  return {
    root: WEB_DIR,
    envDir: ROOT_DIR,
    plugins: [react(), tailwindcss()],
    define: {
      'import.meta.env.VITE_DEMO_MODE': JSON.stringify(
        mode === 'development' && (process.env.DEMO_MODE ?? env.DEMO_MODE) !== '0'
          ? '1'
          : '0',
      ),
    },
    resolve: {
      alias: {
        '@': path.resolve(WEB_DIR, './src'),
        '@shared': path.resolve(ROOT_DIR, './shared'),
      },
    },
    server: {
      host,
      port,
      strictPort: true,
      watch: usePolling ? { usePolling: true, interval: 300 } : undefined,
      hmr: hmrClientPort ? { clientPort: hmrClientPort } : undefined,
      fs: {
        allow: [ROOT_DIR],
      },
      proxy: {
        '/api': {
          target: apiOrigin,
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: path.resolve(ROOT_DIR, './dist'),
      emptyOutDir: true,
      sourcemap: false,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /node_modules\/(react|react-dom|scheduler)\//,
                priority: 25,
              },
              {
                name: 'recharts-vendor',
                test: /node_modules\/(recharts|d3-[^/]+|victory-vendor|react-redux|@reduxjs)\//,
                priority: 20,
              },
              {
                name: 'motion-vendor',
                test: /node_modules\/(motion|motion-dom|motion-utils)\//,
                priority: 18,
              },
              {
                name: 'radix-vendor',
                test: /node_modules\/(radix-ui|@radix-ui|class-variance-authority|cn|clsx|tailwind-merge|@tanstack\/react-table|@tanstack\/table-core)\//,
                priority: 15,
              },
            ],
          },
        },
      },
    },
  };
});
