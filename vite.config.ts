import { configDefaults } from 'vitest/config';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves the site from a folder, so every address in the build is relative.
  base: './',
  // Inlined files become data: addresses, which the content security policy would block.
  build: {
    assetsInlineLimit: 0,
    // The city list and zone table are most of the bundle, and every conversion needs them.
    chunkSizeWarningLimit: 1100,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
});
