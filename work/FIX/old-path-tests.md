# Tests of the old order path: moved, changed or gone

"Gone" always names the test that proves the same about the new path, or says why nothing needs it.

## Moved, they still prove something

| Test | Now |
| --- | --- |
| `gs/envelope` R-59 | the three messages of `legacy.json` on four kinds of copy and on an empty Sheet: refusal, one Log row, no other write, no new tab, no email, no fetch. Red before: 13 of 13 |
| `gs/orders` R-59, `gs/f-6-data` month and change-over | messages of version 1 between real orders change no order, no sum and no archive |
| `gs/f-6-break` odd version 1 messages | never throw, and never get ok |
| `gs/attack-story` (150 old orders) | the old book is written by `oldRowOf` in `gs/old-kit.mjs`. Compared with the old script once, before it went: 400 rows, all cells equal |
| `gs/sheet` old Orders tab | becomes an archive as it is; "Orders v1" stays |
| `gs/fix-review` 1.6, `gs/migrate-tabs` R-59 | Take orders and First set-up refuse with an old `Code.gs`, in place of the new one or beside it. `main`, `v2` and `release/launch` all have the function that is looked for (`markClaimed_`) |
| `gs/v1` R-44, no email address in the code | `gs/sheet` |
| `unit/f5-breaker` B3 | the same 495,000 prices against `piecePrice_` in `Pricing.gs`. It was an expected failure before, now it passes |
| `unit/f5-data-parity` | stays until the old script is retired: that one reads `/pricing.json` of the **new** site. Its sum is copied into the test |
| `uat/fake-backend` | orders of today through the local sheet; the reset and slot tests as they were |
| quantities that only look like numbers (`uat/fix1-breaker` F2, `uat/fake-backend`) | `gs/orders` R-01 |

## Gone

| Test | Why |
| --- | --- |
| `gs/v1`: one row and email, "I have paid" | `gs/orders` what is saved; `gs/claims` every status |
| `gs/v1`: "Came from" cannot become a link | the new email has no such lines; `gs/emails` R-28 |
| `gs/v1`: no email without NOTIFY_EMAIL; flush after the lock | `gs/emails` OWNER_EMAIL empty; `gs/sheet` one place takes the lock |
| `gs/sheet` safeCell_, `sd1-breaker-orders` F3, T5 in `uat/*` | `gs/sheet` R-31, R-32; `gs/orders` R-31 |
| `sd1-breaker-orders` F1, `sd1-data-record`, T2 in `uat/*` (Match? column) | a changed order is refused and not flagged: `gs/orders` every example, R-02, R-01 |
| `uat/f5-breaker-server` | `gs/pricing`: same answer as the site for 5,000 carts |
| `uat/fix1-breaker-server`, `uat/ver1-breaker-server`: line breaks in email and Sheet | `gs/emails` R-28; amounts from outside are never written (`gs/orders` R-02) |
| the same: a guessed reference marks an order as paid | `gs/claims` R-06: needs the token |
| the same: order sent twice, same reference on two orders | `gs/orders` R-10; the server makes the reference (`gs/sheet` B-1) |
| `uat/fix1-data`: own column, sorted Sheet, owner's status, offer edges | `gs/sheet` columns on the right; `gs/claims` sorts, every status; `fixtures/pricing-cases.json` |
| `uat/fix1-data`: note with `'`, name with a line break (known faults) | `gs/sheet` R-31 has `'quoted`; `gs/envelope` text is cleaned |
| `unit/name-rule` | `unit/form-checks` compares form and contract; `gs/envelope` has the Marathi joiners |
| `gs/f-6-data` D2, D4, D8 and "never touches a status" (old tab) | they were about where old orders are saved. None are |
| `gs/fix-review` an old order without properties | the same |
