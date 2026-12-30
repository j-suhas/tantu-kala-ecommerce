# Verify: SHOP-FIX (31 Dec 2026)

Lead, on the branch with the release (and SCRIPT-FIX) merged in: build ok; all eight `check:*` ok; unit and order tests in the last line below.

Builder, on 52a2474: eight browser spec groups on android-small, iphone and desktop: 417 passed, 6 skipped, 0 failed. Before the last points also the request forms
with their switch on in a throwaway build: bulk 99 passed, custom 141 passed (android-small, iphone); these were not run again after the last points.
A failing test came before each repair. Twenty faults were repaired in the first round, eight in the second.

The separate testers of D-112 come in QA-SCREENS, on the merged shop, for this task and PAY-DEVICE together (lead's ruling: one deep pass on the combination
finds more than two on halves). Nothing goes to Suhas before that pass.

Unproven: real phones; `scripts/make-placeholders.mjs`.

Unit and order tests on this combination: vitest 149 files, 5421 passed, 1 todo; `npm run test:uat` 50 of 50.

Result: PASS
