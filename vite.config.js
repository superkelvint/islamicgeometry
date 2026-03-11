import { defineConfig } from 'vitest/config';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import solidPlugin from 'vite-plugin-solid';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  base: '/islamicgeometry/',
  plugins: [solidPlugin()],
  appType: 'mpa', // Explicitly disable SPA fallback to root index.html
  resolve: {
    // Force solid-js to its reactive browser build instead of the server stub
    alias: {
      'solid-js/web': resolve('./node_modules/solid-js/web/dist/web.js'),
      'solid-js': resolve('./node_modules/solid-js/dist/solid.js'),
      '@visual-tests': resolve(__dirname, 'visual-tests'),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        visualTests: resolve(__dirname, 'visual-tests/index.html'),
      },
    },
  },
});
