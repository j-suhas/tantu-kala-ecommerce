# Verify: F-6, the new order script

Checked by the lead, 24 Dec 2026, with `release/launch` merged in. **Nothing has run on Google yet:** the push to the test copy comes after the merge, and `handoff.md` has 28 steps for it.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 2286 passed, 0 failed (D4, D5 and D9 stand as known faults) |
| `npm run test:uat` | 88 pass, 0 fail |
| `check:seo deps pii urls csp content ui scope` | all pass |
| `core-order` in the browser, today's checkout | passed on desktop, small Android and iPhone (data tester); on 4 browsers (builder) |

## Testers

| Tester | Did | Found |
| --- | --- | --- |
| tk-test-breaker (Opus) | 5,060 runs with a fault around each service call, 40,000 random price comparisons, 6,000 full orders, 15,524 hostile messages, 14,049 old against new v1 messages | 1 Major, 2 Minor, 3 Nit, 1 risk only Google can settle. Fixed, B3 down from 60 to 15 seconds |
| tk-test-data (Opus) | every cell of 9 hand-written orders, 300 orders with 64 kinds of owner edits, change-over from v1, the README word by word | 1 Major, 7 Minor, 1 Nit. The Major and five others fixed; D4, D5, D9 accepted, see `handoff.md` |

Not used: the journey, device and look testers, because this task has no page.

## Known and accepted

- Whether orders at the same moment are safe at Google rests on `flush()` and `appendRow`. Steps 15, 16, 19 and 21 of the handoff decide it. Until then the script must not go to production.
- R-10, a small gap: a refusal can come just before a slower copy of the same message is saved.
- With equal build IDs a refusal can rest on an old price list. The build ID is set by PB-1.
- 300 valid fake orders close the shop for a day (R-15, accepted).

Result: PASS
