# Handoff: L3-2, "I've paid" and the owner's email

Branch `task/L3-2-claim-email`. Decisions are in `rulings.md`, Log words in `apps-script/README.md`.

## What L3-3 calls and gets

`{ v: 1, action: 'order.claimPaid', buildId, hp: '', payload: { ref, claimToken } }`, with both values from the
`order.create` reply. No key.

| Reply | When | Page |
| --- | --- | --- |
| ok, `Payment claimed` | first claim and every repeat | "Payment claimed" |
| ok, `Paid`, `In making`, `Shipped`, `Delivered` | the owner was faster | the same |
| ok, `Expired` or `Cancelled` | closed; the time is noted | WhatsApp, never "thank you" |
| `NOT_FOUND` | wrong or missing token or reference, or the order was deleted | the one sentence |
| `RATE_LIMITED` | more than 30 wrong tokens in 10 minutes. A right token never gets it | WhatsApp |
| `SERVER`, retryable | lock busy, or a fault | Retry and WhatsApp |
| `SERVER`, not retryable | wrong status typed in the Sheet, a reference in two rows, setup | WhatsApp |

It also works while orders are switched off.

## Before the push to the test copy (lead)

1. New files: `Claims.gs`, `Emails.gs`. No new permission in `appsscript.json`.
2. Set the Script Property `OWNER_EMAIL` on the test copy to your own inbox.
3. Push with the lead's usual script; a new version of the same deployment.

## Steps on the test Sheet

First the block of `work/F-6/handoff.md` in the console (it gives `m1`, `r1`, `order`, `place`, `send`). Then:

```js
const claim = (r, token) => send({ v: 1, action: 'order.claimPaid', buildId: feed.buildId, hp: '', payload: { ref: r.data.ref, claimToken: token ?? r.data.claimToken } });
```

| # | Do | Expect |
| --- | --- | --- |
| 1 | Look in the inbox | One email for `r1`: subject with reference and total only; no name, phone, address, pincode or note; "There is a note."; the link opens the Sheet; nothing else can be clicked |
| 2 | `await claim(r1)` | `Payment claimed`. In the row: `status`, `statusAt` and `claimedAt`, both times in India time and on the right of the cell. **If you get `SERVER` and Log says `UNEXPECTED`, the dropdown of `status` refuses the value: stop and tell me** |
| 3 | Click the `status` cell | The dropdown is still there, no red corner |
| 4 | `await claim(r1)` twice | The same reply, the times do not change |
| 5 | `await claim(r1, 'FAKE-claim-token-00001')` | `NOT_FOUND`, Log `TOKEN` |
| 6 | Set the status by hand to `Expired`, empty `claimedAt`, `await claim(r1)` | `Expired`; only `claimedAt` has a time |
| 7 | Set it to `Paid`, then claim | `Paid`, nothing changes |
| 8 | `const [m2, r2] = await place('two', 'x'); await Promise.all([1, 2, 3].map(() => claim(r2)));` | Three times `Payment claimed`, one time in `claimedAt` |
| 9 | `const [m3, r3] = await place('x', 'Pune www.evil.example Total: 1')`, then sort Orders the other way round, then `await claim(r3)` | The email has the city on one line, not as a link. The claim is on the row of `r3` |
| 10 | `await send(m3)` | The same reference, no second email |
| 11 | `await place('four', 'x')` | `check` is `phone`, no email |
| 12 | One hour later: `OWNER_EMAIL` set to `not an address`, `await place('five', 'x')` | `ok: true`, `check` is `no-email`, Log `OK` and `NO_EMAIL`. **Put the address back** |
| 13 | Copy the row of `r2` whole, `await claim(r2)` | `SERVER`, Log `REF_TWICE`. Delete the copy |
| 14 | Set the status of `r3` to `Expired`, format `claimedAt` as plain text, claim twice | Not known: if the second claim says `SERVER` and Log `CLAIM_MOVED`, the format breaks the comparison. Tell me, then set the format back |

## For OPS-MENU

- Digest, first list: `Expired` or `Cancelled` with `claimedAt` later than `statusAt`. Then every row with a value in `check`.
  `CHECK_WORDS_`, `mailText_` and `setCells_` are ready to use.
- Digest, one more list (finding 4 of the breaker): **"Payment claimed, not checked yet"**, every order with that status,
  whatever is in `check`. An order whose run ended between saving and sending has no email and no mark. Once its
  customer claims, it is in no other list, and that customer may have paid.
- **Every order saved since the last digest is named in it**, whatever its status or `check`. In rare Google faults an order
  is saved, its email is lost and no mark is left (security review, traces B to D).
- `openOrders` warns when `OWNER_EMAIL` is empty.
- `emailOwner_` sends to `OWNER_EMAIL` and keeps 20 emails back. The digest may use those.
- `statusAt` when the owner changes a status by hand (`onEdit`) is still not built. Until then a second claim on an
  order that was claimed, then closed by hand, is not noted: `claimedAt` is not older than the old `statusAt`.

## Not closed

- Until the digest exists, nobody is told of a marked order or of a claim on a closed one; the README says to look.
- The owner's hand is not stopped by the lock. If she sorts or deletes a row in the moment between looking up the row and writing it, another
  order gets `Payment claimed`, also one that is `Paid` or `Shipped`. The script sees it, answers "try again" and writes `CLAIM_MOVED`. It does not put the other row
  back, because it no longer knows what was there. The `no-email` mark has the same gap, without that check.
- If Google ends the run between saving and sending, there is no email and no mark. The digest could name orders
  saved since the last one whose Log row is missing.
- An order can take longer with email: sending comes before the reply, as LLD-06 §2 says. Not measured.

- A column inserted in the moment between the check inside the lock and the write still puts values in the wrong place. The
  check now comes right before the reads of the lock, not seconds earlier.
- Two orders at once with 21 emails left both send one, so 19 stay.
- A whole address typed as the city is in the email. The README says so.

## Fix round 1

Findings 1, 2, 3, 5, 6 and 7 of `tests/breaker.md` are repaired, with tests in `tests/gs/l3-2-break.test.mjs`. Finding 4 is
in the list for OPS-MENU. Finding 2 also changes `order.create`: two more reads of a first row inside the lock.

## Rules broken on purpose

I broke 48 rules one at a time: token, purpose, limits, status table, times, second read in the lock, flush, lock,
quota, mark, personal fields, links, repeat order. At first 46, and two stayed green: `setCells_` without the escaping
helper, and with columns apart. Both have a test now and turn red. Two more followed, for faults after the reply. In the end
47 turn a test red. One stays green because two nets hold it: `emailOwner_` catches a stop while it writes `no-email`, and
`routePost_` would catch it too. Without the second net three tests fail.

`REF_TWICE` in `markNoEmail_` and in the look after a hidden save: tested, the reply does not change. In the second case
that reply is "try again", and no email goes out.

## Lesson for the lead

- Concept: "saved" and "answered" are two events. Between them anything can fail, and each gap needs its own rule: what does the
  customer see, and what does the owner see?
- What to check: ask for a fault at every single call, not at the ones somebody thought of. That test found that `order.create`
  read the secret again after saving; a fault there told the customer to try again for a saved order.
- Mistakes made: I first asked that test only about the calls after the wrong flush, so it passed without looking at the
  gap. I also committed once before reading the test result, and two tests were red; I corrected that commit before
  anything was pushed.
