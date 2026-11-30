import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Logic tests only (adapters, tab models, services; scripts/: release scripts, US-27). The UI
    // is checked in the real app (WebView2 remote debugging, docs/agent/testing.md).
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
