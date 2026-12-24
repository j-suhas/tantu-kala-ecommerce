# data: OPS-MENU part A (2026-12-24) · model Opus 5.6 · seeds 1 to 12

Rounds: data and owner-ops, on the six parts of the lead's brief. Not done: the core check in the browser and the two wildcards
(edge, attack); part A has no page, and single functions with extreme input are the breaker's. "Offline after submit, sent again", gift wrap
and another city are in the simulation.

Covered: `order.create`, `order.claimPaid`, Mark paid, Mark shipped, `onEdit`, both jobs, the triggers' texts, the README, the handoff steps, all
through the real `.gs` files with the stand-ins of `tests/gs/harness.mjs`. Nothing ran at Google.

Run: `npx vitest run --root work/OPS-MENU` (15 seconds; 67 once, on a busy laptop). 5 tests hold, 12 fail on purpose, one or more for each finding D1 to D10.
Where words in the README would be enough, the test takes them as a repair too. `npm test` does not start this file.
Before it: `npx vitest run tests/gs`, 634 passed.

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual | Test |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | Major | After Mark paid on the wrong order, the right order cannot be marked paid with its number (`Paid.gs`, `checkUnused_`) | Two orders. Mark paid on A with the number of B's customer. Set A back to `Payment claimed` (the README's only advice). Mark paid on B | B becomes `Paid` | "this payment number is already used for A". A keeps the number in `paymentRef`, and neither window nor README says to empty that cell. **Customers** also goes on counting A | D1 |
| D2 | Major | The advice for "Paid without a payment number" sets a shipped or delivered order back to `Paid` (title in `Scan.gs`, README "Set to `Paid` by hand?") | `Paid` by hand, Mark shipped (allowed, ruling 7), `Delivered`. The night names it. Do what the line says | The order is `Delivered` with a number | It is `Paid`. Nothing says to choose the old status again. The night is content, the order stands among those to send, and Mark shipped takes it a second time | D2 |
| D3a | Major | The README's way to write down another order can close it the next morning (`README.md`, "When you copy a row") | Copy an order that is `Placed` for 60 hours, empty `key` and `paymentRef`, new `ref`, "choose its status again" | `statusAt` is new (the same sentence) | Choosing `Placed` on `Placed` is no change, so `onEdit` writes nothing. The next morning the order is `Expired`, without a reminder. Another status first, then `Placed`, works | D3a |
| D3b | Minor | The same advice leaves the times of the old order | Copy an order that was delivered, then pay, ship and deliver the copy | The times of the new order | `createdAt` is that of the old order, so `lastOrderAt` in Customers is 20 days old. `deliveredAt` is before `shippedAt`, because a time that is there stays | D3b |
| D3c | Minor | The same advice makes a row that the nightly check calls a fault | Copy as told | No email | "An order without rows in OrderItems". The README does not say to copy those rows too | D3c |
| D4 | Minor | Items of an order that broke off: the README says "you need to do nothing", the nightly email names them again each week for good | One such row, 22 nights | Following the advice ends the emails | 4 emails. The same 4 for a photo that was not saved: what she can do about it is written nowhere | D4 |
| D5 | Minor | The list "Not paid yet" stops at 30, and the rest is never named again (`Jobs.gs`, `LIST_MAX_`) | 45 orders of one day, unpaid | Each order is there once (README); K-7 | 30 named, "and 15 more, see the Sheet", nothing the next day. Ruling 15 gave new orders 300 lines for this very reason | D5 |
| D10 | Minor | Two mornings in a row without an email or a run: the reminder is lost and the order closes in silence | Placed at noon, named the next morning. The email fails on the two mornings after. Then all is well | "The next one has the same lines and the new ones" (brief, README `DIGEST_FAILED`) | The order is closed on that morning and is in no list. In the simulation 5 or 6 orders in 40 days closed without a reminder (4 days without a run, 5 with failing email) | D10 |
| D6 | Minor | After a changed first row the job says "the next morning goes on" | Insert a column in Orders, run the jobs | The README leads to the cause | Log says `EXPIRE_FAILED DIGEST_FAILED` and `SCAN_FAILED`, without `SETUP`. The README line says to wait. It fails each day until somebody orders and Log says `SETUP` | D6 |
| D7 | Minor | A wrong phone put right on a paid order counts that order for two customers | Mark paid, change `phone`, Mark paid again | "so nothing counts twice" (README) | Both phones have 1 order and ₹400 | D7 |
| D8 | Minor | An order whose `createdAt` is no time is in no list and in no nightly check | `createdAt` typed as text | "every order saved since the last digest" (brief) | No email in the morning, none at night. The same for a `claimedAt` that is text on a closed order. Needs a hand in a protected column | D8 |
| D9 | Nit | "placed 2026-01-01 12:00" is the time when she set it back to `Placed`, not when the order came | `Expired`, back to `Placed`, 25 hours | A true line | The customer ordered 6 days before | D9 |

Result: 0 Blocker, 3 Major, 8 Minor, 1 Nit. D2, D3 (all three), D4 and D6 need only sentences in the README or a title. D1 too: "empty `paymentRef` of the wrong order first".

## The steps in handoff.md

| # | Sev | Finding | Seen |
| --- | --- | --- | --- |
| H1 | Minor | **The block of F-6 comes before step 1 and stops there.** The old Orders tab has no `paymentRef`, so each order is refused with `SETUP` | `Cannot read properties of undefined (reading 'totals')`. Put it after step 1, with "Take orders" switched on |
| H2 | Minor | **Step 6 can spoil step 8.** "Paste `Cancelled` over two status cells at once": when the third order is one of them, it is not `Placed` any more | Step 8 then gives `Cancelled`, not `Expired`. Name the two rows: `m1` of the block and the first order, or place one more |
| H3 | Minor | **Step 9 gives more than "that order".** Step 1 archives Orders but not OrderItems, whose columns did not change | The email also has "Rows in OrderItems without an order" with every old test order, up to 30 lines. "Empty all tabs" instead of "make missing tabs" avoids it (run: no email) |

The other steps gave what the table says. The block's order plus three more from one phone gives the fourth `check` `phone` and no single email; that is right, but the
table does not say it. Fifteen minutes: not measured.

The same reason makes a gap in "Updating the script later": it does not say that a new column needs the tabs made again, and the `SETUP` line
warns against that menu item. For the live Sheet this matters only once it has the v2 tabs.

## The six parts

| # | What was run | Result |
| --- | --- | --- |
| 1 Forty days | 12 seeds, each 328 to 375 orders from the site, 6 to 19 WhatsApp copies, some 230 paid, 210 shipped, 25 late claims, 135 expired, 80 sorts of four tabs, 2 to 15 deleted rows, 4 days without a run, 5 with failing email. After each job and each evening: every cell of Orders, Customers and the statuses of Requests; every email as a whole text; every window | No difference. Two seeds stay in the test file |
| 2 The digest | Whole text compared: titles, counts, lines, order of the lines, link | Every order named once in "New orders", also one that came a second before or after the list, and after failed emails. An order can be in "New orders" **and** in one other list on the same morning (about 110 times in 40 days); never in both reminder lists. Then D5, D8, D9, D10 |
| 3 The nightly scan | The faults inside the month, with whole texts; the advice followed | Found, and quiet when nothing changed. Titles are column names ("itemsSubtotal less discount, plus delivery and wrapFee"), and only one of the 14 says what to do; the README has no table for them as it has for the morning. Then D2, D3c, D4 |
| 4 README and windows | Each menu item in the month; the repairs after `EXPIRE_MOVED` and after a sort during Mark paid, word by word | Those end in a right Sheet: the other order is as before, the right one is done. Then D1, D2, D3, D6, D7 |
| 5 Handoff steps | In order, with old tabs | H1, H2, H3 |
| 6 Old tabs, empty Sheet | Orders without `paymentRef`; a Sheet with only "Sheet1" | Nothing is written, the windows and jobs stop. On a new Sheet the window says "Undo that change first" although nobody changed anything. After the tabs are made both jobs are quiet |

Does the simulation notice a broken script? 20 rules broken one at a time, in memory: 16 seen, 4 not. One of those four, "a time that is there stays", was then put in the simulation
(deliveries with a slip there and back) and is seen now. The other three are an order saved minutes late, the weekly repeat of the nightly
list, and `shippedAt` on a second Mark shipped. `jobs.test.mjs` and `scan.test.mjs` have tests for the first two.

## Not covered

- Google itself: dialogs, permission windows, triggers, protection, copying text out of a window, undo, filters, `onEdit` when the same status is chosen again.
- The core check in the browser, the two wildcards, `scripts/uat`.
- Each of the 14 nightly faults on its own: the builder's `scan.test.mjs` has them. I ran six of them on their own, with their advice where there is one.
- The courier list in Settings, 1,000 orders, two owners at once: the builder's tests and the breaker.
- Orders of the old checkout are not in the daily list (it reads only Orders). The README does not say so. Read, not run.

## Later (ideas, not faults)

- An order that is `Placed` or `Expired` **with** a payment number could be a nightly line: after a slip in the dropdown a paid order closes after 72 hours and nobody is told.
- Customers never goes down to 0: after a refund of a customer's only order there is no later Mark paid. Known in the handoff; it matters for METRICS.
- LLD-06 section 6 still says that Mark paid "adds to Customers totals", and section 7 lists only orders with a `check` for the digest.
