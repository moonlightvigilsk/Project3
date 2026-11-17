import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Logic tests only (adapters, models). The UI is checked in the real app (desktop/e2e).
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
