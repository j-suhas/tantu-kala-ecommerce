# Plan: OPS-MENU part A

Brief: `work/OPS-MENU/brief.md`   Agent: tk-apps-script   Model: Opus
Tests first in `tests/gs/`, seen failing; a commit after each step.

1. Column `paymentRef`, protected columns, tab maker, contract test. The LLD-06 text as a sentence in the handoff
2. `Paid.gs`: Mark paid with Customers totals. `tests/gs/paid.test.mjs`
3. `Shipped.gs`: Mark shipped, courier templates. `tests/gs/shipped.test.mjs`
4. `onEdit`. `tests/gs/edit.test.mjs`
5. `Jobs.gs`: expiry, then the digest. `tests/gs/jobs.test.mjs`
6. `Scan.gs`: the nightly scan, Log clean-up. `tests/gs/scan.test.mjs`
7. Menu items, trigger set-up, `openOrders` warning, permissions
8. README, `work/OPS-MENU/rulings.md` and `handoff.md`

File names are a suggestion. Verify each: its own test file. At the end, side by side: `npm run build`, `npx vitest run`, `npm run test:uat`, every `check:*`.

Approved: lead, 24 Dec 2026

## Part B: Quote a request (`task/OPS-MENU-b-quote`, tk-apps-script, Opus)

LLD-06 §6 row "Quote a request" is the spec. "Request a review" waits for L5-2 and is not in this part.

1. Tests first, each red before: a custom and a bulk request become one order with goods + delivery, the days of `quoteDays`, one line `quote`; the request says `Quoted` with value, date and number; the payment link opens that order and no other.
2. The windows, one file `Quote.gs`, with the helpers of `Offsite.gs`, `PayLink.gs` and `Saving.gs`. No second way to save an order.
3. Quoting again: a new price before payment, after `Expired`, and after `Paid` (refused). Never two open orders for one request, also after a stop half way or a double tap.
4. A request without address or pincode, with own-price goods above the quote limit, with a hostile description, with a phone that has an order today.
5. The digest, the nightly check, expiry, Mark paid, Undo and Erase give the right result for such an order: tests, repairs only where one is wrong.
6. README, steps for the test Sheet in `handoff.md` ("Part B"), rulings.

At the end: build, then every `check:*` and vitest side by side, `test:uat` alone.

Approved: lead, 26 Dec 2026
