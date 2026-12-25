# Verify: OPS-MENU part A, Sheet menu and daily jobs

Run by the builder at 14b2f61, 24 Dec 2026; after it only documents changed. No page of the shop is touched.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 3734 passed, 0 failed |
| `npm run test:uat` | pass |
| `check:seo deps pii urls csp content ui scope` | all pass |

| Tester (both Opus) | Result |
| --- | --- |
| tk-test-breaker | 0 Blocker, 2 Major, 4 Minor, 3 Nit: repaired in fix round 1, one accepted (two accounts can send two digests) |
| tk-test-data | 0 Blocker, 3 Major, 8 Minor, 1 Nit: repaired in fix round 1. A simulated month of 40 days matched its own record |

Known and accepted: `Shipped` chosen by hand is not checked (the night names a double number); deleting a paid row frees its number; Mark shipped does not refuse a second time on an order with `shippedAt`.

Not checked: anything at Google. The steps for the test Sheet are in `handoff.md`; the lead pushes the test copy after the merge.

Result: PASS
