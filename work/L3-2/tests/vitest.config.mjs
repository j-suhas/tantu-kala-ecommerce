// npx vitest run --config work/L3-2/tests/vitest.config.mjs
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['work/L3-2/tests/*.test.mjs'], environment: 'node', testTimeout: 60_000 } });
