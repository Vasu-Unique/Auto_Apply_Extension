import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export const test = !!process.env.SMARTAPPLY_TEST;
export const outDir = test ? 'dist-test' : 'dist';

/** Starting profile: your own seed.local.json when it exists, a made-up person in tests. */
const seedFile = test || process.env.VITEST ? 'tests/seed.json' : 'seed.local.json';
const seed = existsSync(seedFile) ? readFileSync(seedFile, 'utf8') : '{}';

export default defineConfig({
  define: { __SEED__: seed },
  plugins: [
    react(),
    tailwindcss(),
    {
      // Automated tests cannot click the toolbar icon, so their build gets access to the local test pages only.
      name: 'test-manifest',
      closeBundle() {
        if (!test) return;
        const file = resolve(outDir, 'manifest.json');
        const manifest = JSON.parse(readFileSync(file, 'utf8'));
        manifest.host_permissions = ['http://localhost/*', 'http://127.0.0.1/*'];
        writeFileSync(file, JSON.stringify(manifest, null, 2));
      },
    },
  ],
  build: {
    outDir,
    emptyOutDir: true,
    target: 'chrome121',
    // Extension pages may not load fonts from data: addresses.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: { popup: 'popup.html', app: 'app.html', background: 'src/background.ts' },
      output: { entryFileNames: (chunk) => (chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js') },
    },
  },
});
