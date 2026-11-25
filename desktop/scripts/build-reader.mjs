#!/usr/bin/env node
// US-26: builds the reading web app (frontend/) into desktop/public/reader/. Vite copies public/
// into dist/, so the app serves it at /reader/index.html; the Reader, Grammar and Notebook tabs
// show it in iframes (src/tabs/ReaderTab.tsx). `npm run dev` and `npm run build` run this first.
// frontend/ keeps its own toolchain and node_modules (not an npm workspace): install it with
// `npm ci --prefix frontend` once.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const frontend = fileURLToPath(new URL('../../frontend/', import.meta.url));
// No trailing backslash: inside the quotes below, \" would escape the closing quote.
const outDir = fileURLToPath(new URL('../public/reader', import.meta.url));

if (!existsSync(new URL('../../frontend/node_modules/vite/', import.meta.url))) {
  console.error('frontend/ is not installed: run `npm ci --prefix frontend` at the repo root (US-26).');
  process.exit(1);
}

// --mode desktop: .env.desktop (API of the bundled backend), relative paths, no Google Fonts.
const result = spawnSync('npx', ['vite', 'build', '--mode', 'desktop', '--outDir', `"${outDir}"`, '--emptyOutDir', '--logLevel', 'warn'], {
  cwd: frontend,
  stdio: 'inherit',
  shell: true,
});
process.exit(result.status ?? 1);
