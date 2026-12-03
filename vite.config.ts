/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { pwaServiceWorkerPlugin } from './scripts/pwa-sw-plugin.mjs';

export default defineConfig({
  base: '/SistemiOperativi_Allenamento/',
  plugins: [preact(), pwaServiceWorkerPlugin('so')],
  build: { target: 'es2022' },
  test: {
    include: ['src/**/*.test.ts', 'content/**/*.test.ts', 'scripts/**/*.test.mjs'],
    environment: 'node',
    testTimeout: 20000,
  },
});
