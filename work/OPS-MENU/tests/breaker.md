# breaker: OPS-MENU part A (24 Dec 2026) · model Opus 5.6 · seed OPS-MENU-a

Tested: `task/OPS-MENU-a-daily` at 91d1277. The existing `tests/gs` suite passed there: 634 tests.
Rounds: core (script part only: order, claim, Mark paid, Mark shipped, nightly scan), edge, attack. Wildcards drawn: a11y, data (see "Not covered").

Run the failing tests: `npx vitest run --root work/OPS-MENU`. A plain `npx vitest run` does not see them, because the project's
config takes only `tests/**`. Move them to `tests/gs/` with the repair. All 12 fail today.

**Result: 0 Blocker, 2 Major, 4 Minor, 3 Nit.**

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual | Test |
| --- | --- | --- | --- | --- | --- | --- |
| B1 | Major | One UPI payment pays for two orders when a word stands beside the number | Mark paid on A, type `bank UTR 600112345678` (also `bank UPI`, `bank IMPS`, `bank ref no`). Mark paid on B, type `600112345678`. Or A has `UTR 600112345678`, `600112345678 GPay` or a number with invisible copy marks, put in the cell by hand | R-07: "refuses a number already used"; ruling 4: the bank reference "is checked for reuse too" | Both orders `Paid`. The nightly scan says nothing either: it uses the same `paymentKey_`, which compares the whole text | B1, 7 cases |
| B2 | Major | One status cell that is **pasted** gets no time, and nobody is told | Copy a `Placed` cell, paste it on an order that expired 4 days ago, run the daily job. Or paste `Paid` | LLD-06 §6: `onEdit` "writes the time in `statusAt`, and in `paidAt` … when that fits"; README: an order set back to `Placed` "gets three new days" | `statusAt` stays old, the order is `Expired` again the next morning; `paidAt` stays empty. Google sends a pasted single cell without `value` and `oldValue`, so `e.value === e.oldValue` (Edit.gs) is true and it stops there | B2, 2 cases |
| B3 | Minor | An expired quote leaves its request at `Quoted` for good | Google fails right after `Expired` was written, before the request is set | LLD-06 §7: expire orders "and the request of an expired quote with it"; README `EXPIRE_FAILED`: "the next morning goes on" | The order is no longer `Placed`, so no later run comes back to it. No line in the digest or the scan. The same exit also skips the `EXPIRE_MOVED` look for the orders of that round (read, not run) | B3 |
| B4 | Minor | Lines that come only once are cut and never come again | (a) 160 orders before midnight and 160 after it, each day under its limit of 300. (b) 35 unpaid orders due for a reminder on one day | Ruling 15: 300 is "the most orders of one day", because "a new order that is cut would never be named again"; brief: "every order saved since the last digest" | (a) 300 of 320 named. One list covers parts of two India days, and more after a missed day. In a flood these orders have `many` in `check`, so they got no single email either. (b) 30 of 35 named. The email does say "and N more, see the Sheet" | B4, 2 cases |
| B5 | Minor | Wrong order marked paid: the README has no way back | Mark paid on A with B's number. Set A back to `Placed`. Mark paid on B | README covers a wrong number and a cancelled order, not a wrong order | B is refused: the number "is already used for" A. The owner must empty `paymentRef` on A, a column Sheets warns her about, and nothing says so. A's customer keeps 1 paid order and ₹400 until some later Mark paid for that phone. The same happens to the old phone when a phone is corrected after payment | none: wording and a decision |
| B6 | Minor | `couriers ` (space at the end) or `Couriers` as the key in Settings is ignored without a word | Put such a row in Settings, Mark shipped, nightly job | README: "With a mistake in the list, the window says so" | Only India Post is offered; no warning in the window or the scan | none |
| B7 | Nit | Two accounts can still send the digest twice | Second `dailyJob` starts while the first is about to send | Ruling 14: at most one a day | Two emails. The check and the send are not under the lock. Both triggers fall in the same half hour | none |
| B8 | Nit | A UPI number copied with invisible marks or long dashes is refused with "it has 12 digits" | Paste `600112345678` with U+202A and U+202C around it | A reason that is true for what she sees | She sees 12 digits and is told there are not 12. Typing it works. Devanagari digits are refused the same way | none |
| B9 | Nit | The stand-in is kinder than Google in one place | `edit()` in `tests/gs/harness.mjs` always sends `value` and `oldValue` for one cell | An event as Google sends it | This is why no test saw B2. Add a paste without both | with B2 |

**Proof for B2.** Google's reference only says that both fields are "only available if the edited range is a single cell". That a paste
has neither comes from a logged event in Stack Overflow question 61004713 and from answers 78046195 and 65695840. I did not run it at Google:
paste one status cell on the test Sheet to be sure (one minute).

## What held

- **Core:** 500 - 100 + 89 + 30 = 519 in the reply, the row, the window and after shipping; the item rows add up to 500; Customers has 1 order and ₹400; the scan is silent.
- **Google away** from any call on, for 1, 2, 3, 6 or all later calls (1,372 runs of Mark paid and Mark shipped): no text said "nothing was changed", "is Paid" or "was not changed" against the Sheet. Left out: a `releaseLock` that fails, and a lock that is taken but reports a fault. There the stand-in stops the dialog itself.
- **The owner's hand** at every call (sort, delete this row or the one above, cancel, new row on top; 1,740 runs): no wrong row was written without the text about Version history.
- **Daily job** with a sort, a delete or a customer's claim at every call (752 runs): no claim lost, no wrong order closed in silence.
- **Digest**, 4,800 orders over random days with failed emails, failed properties, missing days, second runs and late saves: none missed; none named twice, except in series where saving the property failed after the email.
- **Numbers:** spaces, hyphens, full-width digits in the window, a number cell, a lost leading 0, and `bank` directly before the UPI number are all refused as used.
- **Tracking:** 17 of 19 hostile templates refused; the other two stay on the courier's own host, also with `../?a#b@e.x/%` as the number.
- **Web:** ten names (`markPaid`, `dailyJob`, `onEdit`, `__proto__`, …), with and without `v`: no `ok`, the order unchanged, no email, no trigger, no HTML.

## Not covered

- Nothing ran at Google: real dialogs, permissions, trigger times, the 6 minutes and a dialog left open for long are open.
- **Cells picked with Ctrl** and changed together: a Stack Overflow question (50769121) says the event holds only the first block. Then only the first order gets its time. Not reproduced; worth one try on the test Sheet together with B2.
- Pasting over a filtered list: hidden rows inside the range may get a new `statusAt`. Not known how Google sends it.
- The moment between the script's look and its write, against the owner's hand, is declared open in the handoff; not filed again.
- Wildcard a11y: there is no page of ours, only Google's dialogs. Wildcard data: only the money chain above; the rest is with tk-test-data. The browser part of core: nothing in `src/` changed.
