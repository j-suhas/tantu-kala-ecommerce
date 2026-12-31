# Plan: L1-4, collections
Brief: `work/L1-4/brief.md`   Agents: tk-data (A), tk-frontend (B)   Model: default

## Step 1 (A): matching logic, tests first
Files: `src/lib/collections.ts`, `tests/unit/collections.test.ts`
Verify: `npx vitest run tests/unit/collections.test.ts` fails before the code and passes after.

## Step 2 (A): config and build check
Files: `src/config/collections.mjs`, the content check, unit test
Verify: each invalid fixture gives its message; empty list passes; `npm run build` exits 0. Commit, handoff, stop.

## Step 3 (B): page
Files: `src/pages/collections/[slug].astro`
Verify: no `dist/collections/` with the empty list; right pieces with a fixture list.

## Step 4 (B): home tiles
Files: `src/components/home/CollectionTiles.astro`
Verify: home page unchanged with the empty list; browser spec with fixtures on android-small, iphone and desktop.

## Done when
- Build, `npm test`, every `check:*` and the browser spec pass; `work/L1-4/gates.md` and `handoff.md` written. Commit, do not push.

Approved: lead, 23 Dec 2026
