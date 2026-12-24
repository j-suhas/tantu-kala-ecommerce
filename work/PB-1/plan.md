# Plan: PB-1, build data pull

Brief: `work/PB-1/brief.md`   Model: Opus
Tests first, seen failing, a commit after each step.

1. `src/lib/settings-schema.ts`, `tests/fixtures/settings-cases.json`, `tests/unit/settings-schema.test.ts`; the content check uses it; comments in `settings.mjs`
2. `scripts/pull-site-data.mjs` with its logic as functions that take `fetch` and the environment as arguments; tests against a local server
3. The address rule of point 8 as a pure function with its six cases; wired into the build
4. Merge `release/launch` first (the lead says when L2-1 part B is in). Then `src/data/site-data.ts`, the readers of `SETTINGS`, `/build.json`, the build ID
5. The look into `dist/` after the build; the sample data
6. `package.json` build script. Compare `dist/` before and after
7. `work/PB-1/rulings.md` and `handoff.md`: lines for L3-1 part B, sentences for the guide, the list for PB-2, the exact variables Suhas sets at Cloudflare (names and where, no values), what LLD-07 should now say

Verify each: its own test file. At the end, at the same time: `npm run build`, `npx vitest run`, `npm run test:uat`, every `check:*`.

Approved: lead, 24 Dec 2026
