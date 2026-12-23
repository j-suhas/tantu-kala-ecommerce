# Plan: R1-BADGE

Approved: lead, 20 Dec 2026 (sprint plan approved by Suhas, D-132).

1. Find the badge count in `src/lib/cart.ts` and the quantity rule the cart page uses. Verify: name both in progress.md.
2. TDD: write unit tests for the seven bad quantities and one normal cart in the existing cart test file. Verify: `npm test` fails on the new tests only.
3. Smallest fix so the badge count reuses the cart page's quantity rule. Verify: the new tests pass.
4. Run `npm test`, `npm run test:uat`, `npm run build`, `npm run check:seo`, `check:urls`, `check:pii`, `check:deps`, `check:content`, `check:scope`. Confirm totals 162, 562 and 879 unchanged and `git diff release/r1 -- apps-script src/data` is empty. Verify: paste the pass counts.
5. Commit `fix(cart): ...`, append each step to `work/R1-BADGE/progress.md`, hand back five lines plus a "Lesson for the lead".
