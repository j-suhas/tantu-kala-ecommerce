# Plan: R2-HARDEN, guards for the R1 fixes
Brief: `work/R2-HARDEN/brief.md`   Agent: tk-data (steps 1 to 3), tk-qa (step 4)   Model: default

## Step 1: content checks
Files: `tests/unit/` (new or existing content test), `scripts/validate-content.mjs` only if it must be importable
Change: fixture with `price: 0` fails with a clear message; a product with no `status` behaves as it does today.
Verify: `npx vitest run` on that file. Show the price test failing with the check removed, then passing.

## Step 2: CSP in the build
Files: `package.json` (`build` line only), `scripts/check-csp.mjs`
Change: `check:csp` is the last build step. It also fails when the number of distinct inline-script hashes differs from the pinned number, or the CSP line in `dist/_headers` is over 1,900 characters. Paste today's count and length first.
Verify: `npm run build` exits 0; with an extra inline script added by hand it exits non-zero; undo the script.

## Step 3: build facts
Files: `work/R2-HARDEN/handoff.md`
Change: what the repository says about the build command and Node version, with file and line.

## Step 4: "I've paid" is never lost
Files: `e2e/r2-harden.spec.mjs` (new)
Change: place an order, tap "I've paid", tap a footer link at once; the row with that reference becomes `CLAIMED PAID`.
Verify: passes on android-small, iphone and desktop, three times in a row.

## Done when
- Build, `npm test` and every `check:*` pass. No test weakened. Committed on the task branch with a handoff. Do not push.

Approved: lead, 23 Dec 2026
