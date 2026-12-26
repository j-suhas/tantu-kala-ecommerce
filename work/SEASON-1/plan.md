# Plan: SEASON-1, one value switches the season
Brief: `work/SEASON-1/brief.md`   Agents: tk-data (A), tk-frontend (B)   Model: default

## Step 1 (A): season logic, tests first
Files: `src/lib/season.ts`, `tests/unit/season.test.ts`
Verify: the tests fail before the code and pass after: `npx vitest run tests/unit/season.test.ts`

## Step 2 (A): config and build check
Files: `src/config/seasons.mjs`, `src/lib/content.ts` or `scripts/validate-content.mjs` (where L2-1 put its check), unit test
Verify: each invalid fixture fails with its message; `npm run build` exits 0. Commit, handoff, stop.

## Step 3 (B): home page
Files: `src/pages/index.astro`, `src/components/home/*`
Verify: `dist/index.html` lists the same pieces in the same order as `release/launch`.

## Step 4 (B): shop order and note
Files: `src/pages/shop/index.astro`, the shop filter script that sorts "Featured", `src/components/ProductCard.astro`, `src/pages/products/[slug].astro`
Verify: same order with and without JavaScript; browser spec with a fixture season on android-small, iphone and desktop.

## Done when
- Build, `npm test`, every `check:*` and the browser spec pass; `work/SEASON-1/gates.md` and `handoff.md` written. Commit, do not push.

Approved: lead, 23 Dec 2026
