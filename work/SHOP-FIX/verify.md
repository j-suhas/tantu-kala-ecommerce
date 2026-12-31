# Verify: SHOP-FIX (31 Dec 2026)

Lead, on the branch with the release (and SCRIPT-FIX) merged in: build ok; all eight `check:*` ok; unit and order tests in the last line below.

Builder, on 52a2474: eight browser spec groups on android-small, iphone and desktop: 417 passed, 6 skipped, 0 failed. Before the last points also the request forms
with their switch on in a throwaway build: bulk 99 passed, custom 141 passed (android-small, iphone); these were not run again after the last points.
A failing test came before each repair. Twenty faults were repaired in the first round, eight in the second.

The separate testers of D-112 come in QA-SCREENS, on the merged shop, for this task and PAY-DEVICE together (lead's ruling: one deep pass on the combination
finds more than two on halves). Nothing goes to Suhas before that pass.

Unproven: real phones; `scripts/make-placeholders.mjs`.

Unit and order tests on this combination: vitest 149 files, 5421 passed, 1 todo; `npm run test:uat` 50 of 50.

## Round 2 (31 Dec, 11:20)

Lead, on the branch with the release and the test lead's work merged in: vitest 5453 passed, 1 todo (one file that needs a finished build ran by itself afterwards);
`npm run test:uat` 50 of 50; build with a made-up order address; all eight `check:*` ok.
tk-qa (Opus, `tests/qa.md`), no Blocker, no Major: it judged every change a builder had made in `e2e/` outside its role, corrected two, and ran on android-small, iphone and desktop:
new spec and qa-screens-a 59 passed; shop-fix-device 81; shop, product, page and hero specs 197; festival, device and look specs 77, with the three known Tab failures of WebKit on Windows;
custom form 211 passed and 1 failed once (then 8 of 8, cause unknown, in `LATER.md` before the form opens); bulk form 149. Each of three repairs taken out turned its tests red.

Left for later: a chip with JavaScript off (N4), the sold-out order in "Featured", `make-placeholders.mjs` without a test. Real phones are in `UAT.md`.

Result: PASS
