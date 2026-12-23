import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(projectRoot, 'index.html'),
        credits: resolve(projectRoot, 'credits.html'),
        licence: resolve(projectRoot, 'licence.html'),
      },
    },
  },
});
