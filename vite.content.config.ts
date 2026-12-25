import { defineConfig } from 'vite';
import { outDir } from './vite.config';

/** The page script is injected on demand, so it must be one plain file. */
export default defineConfig({
  publicDir: false,
  build: {
    outDir,
    emptyOutDir: false,
    target: 'chrome121',
    lib: { entry: 'src/content/index.ts', formats: ['iife'], name: 'SmartApplyContent', fileName: () => 'content.js' },
  },
});
