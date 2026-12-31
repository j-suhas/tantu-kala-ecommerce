# Verify: L3-1 part A, the logic of the new checkout

Checked by the lead, 24 Dec 2026, with `release/launch` merged in. Part A has no page: nothing in the shop uses these files yet, so the device, look and journey testers come with part B.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 2549 passed, 0 failed |
| `npm run test:uat` | 88 pass, 0 fail |
| `check:seo deps pii urls csp content ui scope` | all pass |
| Rules broken on purpose by the builder, one at a time | 32, 35 and 14 in the three rounds; each one that went unnoticed got a test |

tk-test-breaker (Opus): 0 Blocker, 5 Major, 7 Minor, 1 Nit, all fixed. 400 random visits, 500 random payloads and 2,000 random bags. A payment screen without a confirmed order was never reached.

## Known and accepted

- A second order is still possible: from another tab 24 hours after a lost answer, when the browser refuses to store anything and two tabs are open, or when the customer wrongly says "another order".
- One place for the last order: a late answer for an older order can replace the record of a newer unpaid one (accepted, see `rulings.md`).
- Not shown yet: a real browser, the memory of the Back button, real storage limits, the real script. Part B tests them.

# Part B, the checkout page

Checked by the lead at 159833f (source of dd518be), 24 Dec 2026, with `release/launch` merged in. The switch says `'old'`: customers still see the old cart.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 3550 passed, 1 todo, 0 failed |
| `npm run test:uat` | 88 pass, 0 fail, 12 known todo |
| `check:seo deps pii urls csp content ui scope` | all pass |
| Browser tests with the new checkout switched on, small Android, iPhone, desktop | 335 passed, 1 skipped (a finger case on desktop), 0 failed |

| Tester | Result |
| --- | --- |
| tk-test-breaker (Opus) | 2 Major, 4 Minor, repaired in fix round 1 |
| tk-test-device (Sonnet) | 1 Blocker, 1 Major, 4 Minor, 1 Nit, repaired in fix round 1 |
| tk-test-look (Sonnet) | 0 Blocker, 0 Major, 3 Minor, 7 Nit (`tests/look-b.md`). They go into L3-3, which works on the same screens before customers see them |

Not checked: a real phone, a screen reader, in-app browsers, the test Google Sheet. The checkout's own script is 17.7 KB (target 15), accepted; L3-3 must not let it grow.

Result: PASS
