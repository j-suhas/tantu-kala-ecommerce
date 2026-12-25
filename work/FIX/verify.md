# Repairs from the final review: verify

## Area 1, the order script

By the lead on 83419ab (release/launch with the bulk page merged in), 25 Dec.

| Check | Result |
| --- | --- |
| Build; check: seo, deps, pii, urls, csp, content, ui, scope | all ok |
| vitest | 5061 passed, 1 todo |
| test:uat | 88 passed, 0 failed, 12 todo (known) |

32 new tests in `tests/gs/fix-review.test.mjs`. The builder broke 26 rules on purpose; 25 were caught, and the 26th was a needless read that is gone now. The simulated month and the attack tests of ROB-1 and MIG-1 run on the new code.

**Not checked:** nothing has run at Google. Steps for the test Sheet: `handoff-script.md`.

## Areas 3 and 4, content and redirects

By the lead on ad3f128 (with release/launch 8cd7752 merged in), 25 Dec.

| Check | Result |
| --- | --- |
| Build; check: seo, deps, pii, urls, csp, content, ui, scope | all ok |
| vitest | 5110 passed, 1 todo |
| test:uat | 88 passed, 0 failed |

The address check compared the build with what `origin/v2` and `origin/main` publish: 41 addresses, all built or redirected.

**Not checked:** the `_redirects` file on a Cloudflare preview; an empty `shortDescription` from product file to failed build (the parts are tested one by one).

Result: PASS

## The old order path goes (`task/FIX-old-order-path`)

By the lead on aa8abf2, with L3-3 part B in it: build ok, all 8 `check:*` ok, vitest 5198 passed and 1 todo, `test:uat` 48 passed. Browser: `00-slots` and `core-order` on android-small 3 passed; the complete suite at GitHub before the merge. By the builder: the 13 tests of R-59 failed on the old code, both guard tests fail with the guard off.

No attack tester ran: the change only takes code away, and the reviewer tried odd messages on paper. The release test covers the order path again. Not checked: Google. Steps for the test Sheet: an order in the old form gets one Log row (`legacy`, `SERVER`, `OLD_FORMAT`), no other row, no email.

Result: PASS
