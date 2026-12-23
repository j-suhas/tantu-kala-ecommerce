# Verify: R1-BADGE cart badge count (20 Dec 2026)

Branch `task/R1-BADGE-lead` (from `release/r1`). Built by the lead after two agent attempts were blocked at start (the guard hook refuses `npm ci` for worker agents).

Change: `itemCount()` in `src/lib/cart.ts` now sums `wholePieces(qty)`, the same rule the cart page applies when it loads (whole pieces, at least 1, at most 1000). A stored 0, -2 or 2.7 shows as 1, 1 or 2. Non-numeric stored quantities were already dropped by the cart reader.

Ran (real output):
- New tests `tests/unit/cart-badge.test.ts`: 5 of 7 failed on the old code, all 7 pass now.
- `npx vitest run`: 19 files, 362 tests passed.
- `npm run build`: 40 pages built.
- `npm run test:uat`: 39 pass, 0 fail, 2 todo (same as before).
- `check:seo` 0 errors 1 old warning; `check:urls` 31 OK; `check:pii`, `check:deps`, `check:content`, `check:scope` OK.
- `git diff release/r1 -- apps-script src/data`: empty. `subtotal()` and the order code are not touched, so totals 162, 562 and 879 cannot change.

Not run: tester agents (size XS, display only, no money or data path). The 311-test browser suite was not re-run; it is part of the full release verification (#53).

Result: PASS
