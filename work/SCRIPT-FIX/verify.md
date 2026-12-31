# Verify: SCRIPT-FIX (31 Dec 2026)

- Builder's last run on c885c6e: `npm test` 5421 passed, 1 todo; `npm run test:uat` 50 of 50.
- Lead on 1a8e176: build with a made-up local order address, and all eight `check:*`, pass. After that only the README, one window text and tests changed.
- Fresh tester on Opus (`tests/data.md`): real photo files of 29 kinds, two and three windows at once, 14 months of made-up orders over New Year and
  29 February against its own ledger, emails with odd text. No script fault that loses or doubles an order. One Major and three Minor in the README recipes, one Nit in a window text: all corrected (c885c6e).
- The tester planted 8 faults; its month found 7, and an existing test covers the eighth.

Known and left: a request can stay `Quoted` after a re-quote that broke off (Nit, D6). A cut photo that got a right end mark afterwards still passes.
Only Google can prove: the type of a chart sheet, the lock between two real windows, run time with many orders (steps in `handoff.md`).

## Round 2 (31 Dec, 09:50)

Lead, on the branch with the three last repairs: vitest 150 files, 5453 passed, 1 todo; `npm run test:uat` 50 of 50; `check:` pii, deps, scope ok.
Just before those repairs (script and test files only): build with a made-up order address, and all eight `check:*` ok; prose-lint 0 errors on the two guides.
C3 to C9 and C11 of the deep test are repaired, C10 on the side of the script. To try once at Google: `handoff.md`, round 2.

Result: PASS
