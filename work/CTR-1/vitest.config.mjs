// Runs the CTR-1 test before the lead has moved it: npx vitest run --config work/CTR-1/vitest.config.mjs
// Delete this file after the move.
export default {
  test: { root: process.cwd(), include: ['work/CTR-1/unit/*.test.ts'], environment: 'node' },
};
