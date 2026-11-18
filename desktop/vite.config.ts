import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Tauri dev expects a fixed port; TAURI_DEV_HOST is only set for mobile dev (not used).
const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react()],
  // Keep Rust errors visible in the terminal.
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  // WebView2 is Chromium (Edge); no need to transpile for older engines.
  // Two pages: the main window and the look-up popup (US-22).
  build: {
    target: 'chrome120',
    rollupOptions: { input: { main: 'index.html', popup: 'popup.html' } },
  },
});
