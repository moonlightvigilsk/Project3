/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { stripRemoteFonts } from './src/embed.ts'

// https://vitejs.dev/config/
// `--mode desktop` (US-26): the copy built into the desktop app (desktop/scripts/build-reader.mjs).
// Relative asset paths (served under /reader/), API address from .env.desktop, no Google Fonts.
export default defineConfig(({ mode }) => ({
  base: mode === 'desktop' ? './' : '/',
  plugins: [
    react(),
    ...(mode === 'desktop'
      ? [{ name: 'tc-no-remote-fonts', transformIndexHtml: (html: string) => stripRemoteFonts(html) }]
      : []),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
}))
