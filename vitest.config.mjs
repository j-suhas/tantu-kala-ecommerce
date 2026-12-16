import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.mjs', 'tests/**/*.test.ts'],
    exclude: ['tests/uat/**'], // node:test files; `npm test` runs them with `node --test`
    environment: 'node',
  },
});
