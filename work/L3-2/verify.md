# Verify: L3-2, "I've paid" and the owner's email

Checked by the lead, 24 Dec 2026, with `release/launch` merged in. **Nothing has run on Google yet:** the push to the test copy comes after the merge, and `handoff.md` has 14 steps for it.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 3164 passed, 1 todo, 0 failed |
| `npm run test:uat` | 88 pass, 0 fail |
| `check:seo deps pii urls csp content ui scope` | all pass |

## Testers

| Tester | Did | Found |
| --- | --- | --- |
| tk-test-breaker (Opus) | 12 acts at every Google call of an order and 16 at every call of a claim, 6,000 orders with random faults, 3,000 with hostile texts, 4,000 floods | 0 Blocker, 0 Major, 4 Minor, 3 Nit. Six fixed; one goes to the digest of OPS-MENU |

Not used: the data tester (the breaker compared Sheet, reply and email at every fault) and the journey, device and look testers, because no page uses this yet.

## Known and accepted

- In rare Google faults an order is saved and its email is lost without a mark. The order is safe in the Sheet. The digest of OPS-MENU must name every new order; until then, look at the Orders tab daily.
- If the owner sorts or deletes a row in the instant a claim is written, another order can get it. The Log says `CLAIM_MOVED` and the README says how to put it back.
- With `OWNER_EMAIL` empty no email goes out. LAUNCH-CHK sets it.

Result: PASS
