import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version?: string;
};
const readmeEn = readFileSync(new URL('./README.md', import.meta.url), 'utf8');
const readmeZh = readFileSync(new URL('./README-zh_CN.md', import.meta.url), 'utf8');

export default defineConfig({
  root: 'client',
  publicDir: '../public',
  plugins: [vue()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version ?? '0.0.0'),
    __APP_README__: JSON.stringify(readmeEn),
    __APP_README_ZH__: JSON.stringify(readmeZh),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./client/src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: '../dist/static',
    emptyOutDir: true,
  },
});
