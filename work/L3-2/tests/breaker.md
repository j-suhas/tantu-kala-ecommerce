# breaker: L3-2 (2026-12-24) · model Opus 5.6 · seed L3-2-breaker

Branch `test/L3-2-breaker`, from `task/L3-2-claim-email` at e75ef5b. Everything ran in Node on `tests/gs/harness.mjs`;
nothing was sent to Google.

Rounds: core (the server part: amounts, row, email, claim, second claim), edge, attack, and two seeded wildcards:

1. 6,000 orders, each with a fault, two faults or an ended run at a random call, and an act of somebody else at another
   one (same order, other order, claim, sort, deleted row), then a retry. Charter: data.
2. 3,000 orders with random hostile city and choice texts; 860 passed the field check and were emailed. The largest
   order and floods. Charters: data and perf, server part only.

Before that: 12 acts at every Google call of `order.create` and 16 acts at every call of `order.claimPaid`, for a
`Placed` and an `Expired` order, comparing Sheet, reply and email each time.

| # | Sev | Finding | Expected (source) | Actual | Proof |
| --- | --- | --- | --- | --- | --- |
| 1 | Minor | The owner deletes the row of an order at the moment its claim is written | Handoff, Not closed: "The script sees it, answers 'try again' and writes `CLAIM_MOVED`" | The next row moves up and gets the claim: another customer's order goes from `Paid` to `Payment claimed`. Reply `ok`, Log `OK` with no word. `soft_` in `claimPaid_` treats "the order is gone" like "the second look failed" | tests "1" |
| 2 | Minor (F-6 has it too) | A column is inserted left of `total` after `openTab_` and before the write. That time holds the fetch of the price list and up to 10 s of waiting for the lock | `Sheet.gs`: "The script writes by place, so it checks the first row before it writes" | The customer gets `ok`, ₹519. After the owner removes the column again, `total` holds `Placed` and `status` a date. Claim: `BAD_ROW`. The right total is only in the email. On an `Expired` order the claim answers `ok` and its time is lost with the column | tests "2" |
| 3 | Minor | A phone typed in `city` or a choice gets into the email when a sign other than space, `.`, `-`, `/`, `_` or brackets is in the middle: comma, long dash, unbreakable dash, `+`, `:`, invisible joiner. An email address with the wide `@` too. So does an address typed as the city, with its pincode | D-66: "Full address and phone stay in the Sheet"; ruling 7 | Shown as typed | tests "3", `explore.mjs` |
| 4 | Minor, for OPS-MENU | An order whose run ended between saving and sending, and that the customer then claims | LLD-06 §7: the digest lists orders with a value in `check`, unpaid `Placed` orders, claims on closed orders | No email, empty `check`, no Log word. The handoff knows the first part. New: after the claim the order is in no digest list either, so the customer who paid is the one nobody hears of. The same holds for every order while `OWNER_EMAIL` is empty (ruling 1), and the digest goes to that same address | test "5" |
| 5 | Nit | The email says "The customer has not paid yet" | Three places, one story | The script does not know that. A repeat and a claim during the sending already give `Payment claimed` in the Sheet; most owners read it later still | test "6" |
| 6 | Nit | `NO_EMAIL` replaces `AFTER_SAVE` in the Log | README: `AFTER_SAVE` means "its customer row or a count is missing" | The owner is not told that the customer row is missing | test "4" |
| 7 | Nit | A web address ending in `.भारत` is not broken up: its second sign is a vowel sign, and the rule wants two letters | Ruling 8 | `evil.भारत` stays whole. Not checked if an inbox makes a link of it | test "3" |

Smallest repairs, for the builder to weigh:

- 1: in the second look, let a refusal (`err.reply`) end in `CLAIM_MOVED`; only a real fault keeps the `ok`.
- 2: check the first row once more inside the lock, right after `flush()`.
- 3: in `mailText_` only, allow up to three signs that are neither letter nor digit between ten digits, and add U+FF20
  and U+FE6B to `@`. `looksPersonal_` is shared with other fields, so do not widen it there.
- 4: a digest list "Payment claimed, not checked yet", whatever is in `check`.
- 5: "Look for the payment in your UPI app before you start" is enough.

Known and seen again, not counted: a sort at the moment of the write puts the claim on another row. That row can be `Paid`
or `Shipped`, not only `Placed`, and the README does not say that the old status is only in the version history. Two
orders at once with 21 emails left both send, so the reserve ends at 19.

## Held

- Nobody without the right token moved an order, and no claim gave `Paid`. 14 odd payloads (`__proto__`, objects with a length,
  lists, line breaks, zero-width signs, 90,000 letters, `ref` twice) got the one `NOT_FOUND` and no Sheet read.
- A wrong token makes the same calls to Google, in the same order, for a known and an unknown reference, also past the limit.
- After 2,000 wrong tokens and 2,000 repeats with a right one, a claim, an order and its email went through.
- The `saveOrder_` change: in all runs no email for an order that is not in the Sheet, no `ok` without a saved order, no
  second email, no second row after a retry, and reference and total the same in reply, row and email. The two
  exceptions are finding 2 and a row the owner copied during the run.
- The same order five times, each inside the one before, at six different calls: one row, one email.
- Quota 19, 20 and 21; five odd values of `OWNER_EMAIL`: sent, or marked `no-email`.
- 860 emails with hostile texts: one `Total:` line at the start of a line, no web link, no control or direction sign.
- The biggest body is under 200 kB; texts made to slow the patterns down took under half a second.
- `npx vitest run tests/gs`: 529 of 529 passed.

## Not covered

- Real Google: dropdown on `status`, how long sending takes, whether a tab really shifts between two calls as the stand-in does, how
  an inbox shows or links the text, what `MailApp` does with half a surrogate pair.
- Clock timing of replies: I compared the calls, not milliseconds.
- The site: no page uses this yet, so no browser, device or network part of core and perf.
- `fake-apps-script.patch` was not applied. v1 only through its existing tests.

## Run

`npx vitest run --config work/L3-2/tests/vitest.config.mjs` (24 tests; `test.fails` marks a finding and turns red once it is
repaired), `node work/L3-2/tests/interleave.mjs`, `wild.mjs`, `explore.mjs`. No finding is Blocker or Major, so
nothing was added to `tests/gs/`.

Result: 0 Blocker, 0 Major, 4 Minor, 3 Nit
