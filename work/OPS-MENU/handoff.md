# Handoff: OPS-MENU part A

Branch `task/OPS-MENU-a-daily`. Decisions are in `rulings.md`, the owner's text in `apps-script/README.md`.

## For the lead, before the merge

1. `git apply work/OPS-MENU/lld-06.patch`: puts `paymentRef` after `paidAt` in the Orders row of LLD-06 section 4. Outside
   my scope. Until then one test is red: "migrate makes every tab with the columns of LLD-06 section 4".
2. Also for LLD-06, in words: section 6, Mark paid **works out** the Customers totals again instead of adding (ruling 1);
   section 7, the properties `LAST_DIGEST_REFS`, `SKIPPED` and `SCAN_SEEN`; section 8, the permission below.
3. Confirm rulings 1 and 9.

## New permission

`script.scriptapp`: make, list and delete the script's own time triggers. Google's reference names no smaller one. The
owner has to agree again after the push. Google's reference names no permission for `alert` and `prompt`; step 2 below shows it.

## Steps on the test Sheet (about 15 minutes)

Before: push with your usual script (new files `Owner.gs`, `Paid.gs`, `Shipped.gs`, `Edit.gs`, `Jobs.gs`, `Scan.gs`), new version of the same
deployment, `OWNER_EMAIL` set to your inbox. Then the block of `work/F-6/handoff.md` in the console, for `place` and `m1`.

| # | Do | Expect |
| --- | --- | --- |
| 1 | "Test Sheet: make missing tabs", then type in a `total` cell, then in a `status` cell | The old Orders is an archive tab; the new one has `paymentRef` after `paidAt`. A warning for `total`, none for `status` |
| 2 | Place three orders. Select the first, **Mark paid**, type `600112345678` | Window with reference, customer, total. Then `Paid`, both times, the number. Customers: 1 order, amount without delivery |
| 3 | The same again on the first; then the second with the same number | "already Paid", nothing changes; the second is refused and names the first |
| 4 | **Mark shipped** on the second (`Placed`) | Refused in one sentence |
| 5 | **Mark shipped** on the first, Enter, `EM000000000IN` | `Shipped`, courier, number. **Can you select and copy the message in the window?** If not, tell me |
| 6 | Choose `Paid` by hand for the second; paste `Cancelled` over two status cells at once | A few seconds later `statusAt`, and `paidAt` for the first case |
| 7 | **Set up the daily jobs** twice, agree. In the editor open Triggers | One `dailyJob`, one `nightlyJob` |
| 8 | Third order: `statusAt` four days back. In the editor run `dailyJob` | `Expired`; one email with "New orders since the last list", no name, phone or city; the link opens the Sheet; Log has `dailyJob`, `OK` and the milliseconds |
| 9 | Change a `total` by hand, run `nightlyJob` twice | One email naming that order, not two |
| 10 | Next morning | Look in Triggers, Executions: the job ran at about 9:15 without anybody. Write down its seconds |

To run step 8 again the same day, delete the property `LAST_DIGEST`.

## How often it reads and writes (counted in the stand-in, 1,000 orders)

| Orders to close | Reads | Writes | flush | Lock taken |
| --- | --- | --- | --- | --- |
| 0 | 7 | 1 | 2 | 1 |
| 30 | 46 | 31 | 38 | 4 |
| 300 | 397 | 301 | 362 | 31 |

Seconds are not measured: nothing ran at Google. If each call took a quarter of a second (a guess), that is about 3, 30 and 265
seconds. Closing stops by itself after 3 minutes and goes on the next day, so the email has 3 minutes left.

## What the stand-in assumes

Read in Google's reference: a dialog lets go of the lock; `getProjectTriggers` shows only the triggers of the current account; `nearMinute` is
plus or minus 15 minutes; `oldValue` only for a single cell; scripts do not start `onEdit`; simple triggers stop after 30 seconds.
From memory, not looked up: Sheets refuses to delete all rows that are not frozen; a property holds 9 KB; a warning does not stop a script; a time
trigger reaches the bound Sheet with `spreadsheets.currentonly`.

## Not closed

- The owner's hand is not held by the lock. When she sorts in the moment between look and write, another row can get the values.
  The script sees it, does not say "done", and names every cell to put back. It does not repair the other row.
- `onEdit` cannot see a sort: after a sort within that second, an order of the same status at that place gets the time.
- Protected columns cover the rows a new tab has (1,000). Whether Google extends them for later rows is not known.
- Cancelling a paid order by hand does not lower Customers until the next Mark paid of that phone.
- Notes about a moved row come from one run. If that day's email fails too, only the Log row `EXPIRE_MOVED` tells.
- The start page of India Post answers my command line with 406 (it refuses programs). Open it once in a browser.

## Later

- L5-1: `readCouriers_`, `findCourier_` and `courierLink_` are ready. A tracking number of ten or more digits (Delhivery has such) looks like a phone
  to `looksPersonal_`, and the contract leaves those out of `order.status`.
- L6-1: `addsUp_` for the pay link, `setRequest_` and `changeOrder_` for quotes.
- MIG-1: see ruling 1. LAUNCH-CHK: "Set up the daily jobs" from one account on the live Sheet.
- `scripts/uat/fake-apps-script.mjs` has no protection, dialogs or triggers. Today's tests do not need them.

## Lesson for the lead

- Concept: work a total out again instead of adding to it. An addition has to happen exactly once, which is hard when anything can
  fail; a total from the source rows can be done any number of times.
- What to check: ask which rules were broken on purpose, and what the tests said. All tests were green, and still some rules could be
  taken out without a red test. `tests/gs/ops-gaps.test.mjs` holds those.
- Mistakes made: my test for "the total changed while the window was open" also broke the sum, so another rule refused it and the test
  proved nothing. And one early read command named a blocked word; the hook stopped it and I dropped that part.
