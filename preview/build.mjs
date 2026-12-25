// Builds the installation-free preview into dist-preview/: node preview/build.mjs
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build as bundle } from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const out = 'dist-preview';
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
const read = (f) => readFileSync(f, 'utf8');
const __SEED__ = existsSync('seed.local.json') ? read('seed.local.json') : '{}';

for (const [name, entry, plugins] of [['popup', 'src/popup/main.tsx', [react(), tailwindcss()]], ['app', 'src/app/main.tsx', [react(), tailwindcss()]], ['content', 'src/content/index.ts', []]]) {
  await build({
    configFile: false, publicDir: false, logLevel: 'warn', plugins,
    define: { 'process.env.NODE_ENV': '"production"', __SEED__ },
    build: { outDir: out, emptyOutDir: false, target: 'chrome121', assetsInlineLimit: 1e6, lib: { entry, formats: ['iife'], name: `SmartApply_${name}`, fileName: () => `${name}.js`, cssFileName: name } },
  });
}
await bundle({ entryPoints: ['tests/e2e/fixtures/react.tsx'], bundle: true, minify: true, jsx: 'automatic', outfile: `${out}/steps.js`, define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error' });
for (const f of ['shim.js', 'form-bridge.js', 'form.css']) copyFileSync(`preview/src/${f}`, `${out}/${f}`);

const font = readFileSync('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2', 'base64');

const page = (title, body) => `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>${body}</html>\n`;
for (const name of ['popup', 'app']) {
  writeFileSync(`${out}/${name}.html`, page('SmartApply', `<link rel="stylesheet" href="${name}.css"></head><body data-page="${name}"><div id="root"></div><script src="shim.js"></script><script src="${name}.js"></script></body>`));
}
const scripts = '<script src="content.js"></script><script src="form-bridge.js"></script><script src="shim.js"></script>';
const inject = (html, extra = '') => html.replace('<!doctype html><html><head>', '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="form.css">')
  .replace(/ onsubmit="[^"]*"/, '').replace('</body>', `${extra}${scripts}</body>`);
writeFileSync(`${out}/portal.html`, inject(read('tests/e2e/fixtures/portal.html')));
writeFileSync(`${out}/steps.html`, inject(read('tests/e2e/fixtures/react.html').replace('react.js', 'steps.js')));

writeFileSync(`${out}/google.html`, inject(read('tests/e2e/fixtures/google.html')).replace('<link rel="stylesheet" href="form.css">', ''));

const seed = await bundle({ stdin: { contents: "export { SEED_PROFILE } from './src/core/profile';", resolveDir: '.', loader: 'ts' }, bundle: true, write: false, define: { __SEED__ }, format: 'iife', globalName: 'S' });
const profile = new Function(`${seed.outputFiles[0].text};return S.SEED_PROFILE`)();
writeFileSync(`${out}/index.html`, read('preview/src/index.html').replace('manrope.woff2', `data:font/woff2;base64,${font}`).replace("const KEY =", `const SEED = ${JSON.stringify(profile)};\nconst KEY =`));
