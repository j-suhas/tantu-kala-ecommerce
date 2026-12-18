# Plan: L1-1a, catalog and filter logic

Brief: `work/L1-1a/brief.md` (the spec; read it first)   Agent: tk-data   Branch: `task/L1-1a-catalog-filters`
Do not push, do not open a PR.

Approved: lead, 18 Dec 2026. Inside the R1 scope the owner approved on 18 Dec (D-110).

Stop line: both lib files and both test files written, all checks run, `work/L1-1a/handoff.md` written, everything committed on the task branch.

## Step 1: read
The files named in the brief. Verify: write three lines in your notes on what `ShopState` and `Product` contain.

## Step 2: catalog
Test first, then `catalog.ts`. Verify: `npx vitest run tests/unit/catalog.test.ts` fails, then passes.

## Step 3: matching and counts
Test first, then `matchProduct`, `applyFilters`, `chipCounts`. Verify: the CX-4 cases pass.

## Step 4: sorting, grouping, empty state
Test first, then the rest. Verify: sold-out last in all four sorts.

## Step 5: real data and URL round trip
One test on `products.json`; one on `shop()` and `parseShopQuery()`. Verify: counts 26, 6, 3, 26.

## Step 6: checks and handoff
`npm test`, `npm run build`, check-deps, check-pii, check-scope, prose-lint on the handoff. Commit with `git add src/lib tests work/L1-1a` and a `feat(L1-1a): ...` message. Hand back in 6 lines.
