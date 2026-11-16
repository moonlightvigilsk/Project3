import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // No jsdom: core code must not need a DOM.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
