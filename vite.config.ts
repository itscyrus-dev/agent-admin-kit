import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const ROOT_DIR = import.meta.dirname;
const WEB_DIR = path.resolve(ROOT_DIR, './web');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ROOT_DIR, '');
  const apiOrigin = env.VITE_API_ORIGIN?.trim() || 'http://127.0.0.1:4000';

  return {
    root: WEB_DIR,
    envDir: ROOT_DIR,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(WEB_DIR, './src'),
        '@shared': path.resolve(ROOT_DIR, './shared'),
      },
    },
    server: {
      host: '127.0.0.1',
      port: 5173,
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
