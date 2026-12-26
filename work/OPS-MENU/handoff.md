# Handoff: OPS-MENU part A

Branch `task/OPS-MENU-a-daily`. Decisions are in `rulings.md`, the owner's text in `apps-script/README.md`.

## For the lead

LLD-06 is outside my write scope. The lines for sections 3, 6 and 7 after fix round 3 are in `work/OPS-MENU/lld-06-round-3.patch` (`git apply` it).

## New permission

`script.scriptapp`: make, list and delete the script's own time triggers. Google's reference names no smaller one. The
owner has to agree again after the push. Google's reference names no permission for `alert` and `prompt`; step 4 below shows it.

## Steps on the test Sheet (about 15 minutes)

Before: push with your usual script (new files `Owner.gs`, `Paid.gs`, `Shipped.gs`, `Edit.gs`, `Jobs.gs`, `Scan.gs`), new version of the same
deployment, `OWNER_EMAIL` set to your inbox. "First" to "fourth" are the four orders of step 2.

| # | Do | Expect |
| --- | --- | --- |
| 1 | **Test Sheet: empty all tabs**, then **Take orders on the site** | The old tabs are archive tabs. Orders has `paymentRef` after `paidAt` |
| 2 | The block of `work/F-6/handoff.md` in the console (first order), then `await place('two', 'x'); await place('three', 'x'); await place('four', 'x')` | Four rows `Placed`. The fourth has `check` `phone` and no email of its own: all four use one phone |
| 3 | Type in a `total` cell and press Escape or Cancel; choose a `status` | A warning for `total`, none for `status`. Set the status back to `Placed` |
| 4 | Select the first, **Mark paid**, type `bank UTR 6001 1234 5678` | A window with reference, customer, total. Then `Paid`, both times, and only `600112345678` in `paymentRef`. Customers: 1 order, amount without delivery |
| 5 | **Mark paid** on the second with `600112345678` | Refused; the text names the first and "Undo Mark paid" |
| 6 | **Undo Mark paid** on the first, Yes. Then **Mark paid** on the second with `600112345678`, and on the first with `600199999999` | The first is `Placed` and Customers 0; at the end both are `Paid` and Customers has 2 |
| 6b | Set the second to `Cancelled` by hand (a refund), then **Mark paid** on the third with `600112345678` | Refused; the text names the second and "also after a refund". Customers still says 2 |
| 7 | **Mark shipped** on the third, then on the first: Enter, `EM000000000IN` | Refused in one sentence; then `Shipped`, courier, number. **Can you select and copy the message in the window?** If not, tell me |
| 7b | Set the first to `Paid` by hand, **Undo Mark paid**, Yes, **Mark paid** with `600199999999`, then set it back to `Shipped` | Undo and Mark paid both say "It was shipped already, so do not send it again". Courier and number are still there |
| 8 | **Paste one status.** Choose `Payment claimed` for the third. Copy that cell, paste it on the status of the fourth | A few seconds later both have a new `statusAt`. **If the fourth has not, stop and tell me** |
| 9 | Click the status of the third, hold Ctrl, click the status of the fourth, type `Payment claimed` and press Ctrl+Enter | Not known: does `statusAt` move for both? Tell me |
| 10 | Choose `Placed` for the third, then type a time four days back in its `statusAt` | The warning, then your time |
| 11 | **Set up the daily jobs** twice, agree. In the editor open Triggers | One `dailyJob`, one `nightlyJob` |
| 12 | In the editor run `dailyJob` | The third is `Expired`. One email: the fourth under "Payment claimed", four new orders, the third under "Closed since the last list"; no name, phone or city; the link opens the Sheet. Customers says 1 now, because of the refund. Log has `dailyJob`, `OK` and the milliseconds |
| 13 | Add 100 to the `total` of the fourth, run `nightlyJob` twice | One email naming only the fourth, not two |
| 14 | Next morning | Triggers, Executions: the job ran at about 9:15 without anybody. Write down its seconds |

To run step 12 again the same day, delete the property `LAST_DIGEST`.

## How often it reads and writes (counted in the stand-in, 1,000 orders)

| Orders to close | Reads | Writes | flush | Lock taken |
| --- | --- | --- | --- | --- |
| 0 | 11 | 1 | 4 | 3 |
| 30 | 50 | 31 | 40 | 6 |
| 300 | 401 | 301 | 364 | 33 |

Seconds are not measured: nothing ran at Google. If each call took a quarter of a second (a guess), that is about 3, 30 and 265
seconds. Closing stops by itself after 3 minutes and goes on the next day, so the email has 3 minutes left.

## What the stand-in assumes

Read in Google's reference: a dialog lets go of the lock; `getProjectTriggers` shows only the triggers of the current account; `nearMinute` is
plus or minus 15 minutes; `value` and `oldValue` only for a single cell; scripts do not start `onEdit`; simple triggers stop after 30 seconds.
From the breaker's report, not checked at Google: one pasted cell has neither `value` nor `oldValue` (step 8 shows it).
From memory, not looked up: Google takes 200 KB for one email; Sheets refuses to delete all rows that are not frozen; a property holds 9 KB; a warning does not stop a script; a time
trigger reaches the bound Sheet with `spreadsheets.currentonly`.

## Not closed

- The owner's hand is not held by the lock. When she sorts in the moment between look and write, another row can get the values.
  The script sees it, does not say "done", and names every cell to put back. It does not repair the other row.
- `onEdit` cannot see a sort: after a sort within that second, an order of the same status at that place gets the time.
- Protected columns cover the rows a new tab has (1,000). Whether Google extends them for later rows is not known.
- A refunded order leaves Customers the next morning, not at once. Set back to `Paid` by hand it counts again only after Mark paid.
- A paid order whose row is deleted frees its number. The README says not to; nothing stops it.
- `Shipped` chosen by hand is not checked for a used number. The night names it.
- After Undo, a request that said `Accepted` is `Quoted` again; a quote past its last day closes the next morning.
- Orders of the old checkout are not in the morning email, and the README does not say so.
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
- A second one from the fix round: a refusal needs a way out. "This number is already used" was right, and still left the owner with a wrong
  order and no step to take. Ask of each refusal what she does next, and try exactly that.
- Mistakes made: my test for "the total changed while the window was open" also broke the sum, so another rule refused it and the test
  proved nothing. And one early read command named a blocked word; the hook stopped it and I dropped that part.

# Part B: Quote a request

Branch `task/OPS-MENU-b-quote`. Code: `apps-script/Quote.gs`; small changes in `Offsite.gs` (`askMoney_` taken out, a title for two helpers),
`Orders.gs` and `Jobs.gs` (`isFromSite_`), `PayLink.gs` (words), `Menu.gs`. Rulings 45 to 56. No new permission, property, column or package.
`patches/lld-06-quote.patch` is for LLD-06 section 6.

## Steps on the test Sheet

`ENV` is `test`, and `SITE_URL` is the test site. Send one custom request with quantity 3 from the site, or type a row in **Requests**.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Click the request, **Quote a request**, `1500`, `89`, look at the last window, **No**, close | Total 1589 and a last day 10 days on. **Orders** has no new row |
| 2 | The same, then **Yes** | **Orders**: one row, `Placed`, `website` (or what you chose), 1500, 89, 1589, `key` `quote:RQ-…:1`. **OrderItems**: one row, slug `quote`, `qty` 1, `pieces` and `units` 3. **Requests**: `Quoted`, 1589, the day, the reference. A text with a link |
| 3 | Open the link | 1589 |
| 4 | Quote again, Enter, Enter, **Yes** | Still one row, the same link |
| 5 | Quote again, `1700`, Enter, **Yes** | The first row is `Cancelled`, a second one has 1789, and `orderRef` names the second. The first link shows no amount |
| 6 | Set the second to `Expired`, quote again, Enter, Enter, **Yes** | `Placed` again, the same link |
| 7 | **Mark paid** on it with `600112345677`, then quote again | The request is `Accepted`; the window refuses and says so. Then **Undo Mark paid**: `Quoted` |
| 8 | Empty `SITE_URL`, quote again, then put it back | Refused before any price, and nothing is saved |
| 8a | Quote another request twice with two prices, delete the `Cancelled` row, quote a third price | A new row, and `key` ends in `:3` |
| 8b | **Mark paid** on a replaced (`Cancelled`) order while the new one is `Placed` | The window names the new one and the request, before and after |
| 8c | Copy the row of a quote with its `key`, change `ref`, quote again | Refused; both rows are named. Empty `key` in the copy, and it works |
| 9 | Leave the price window open for seven minutes, then go on | Not known. Nothing may be saved twice |

## Not checked

Nothing ran at Google: how these longer windows look there, and how long they may stay open. Sheets' phone app has no such menu, as far as I
know, so on a phone she needs the browser with the desktop site; that was not tried.

## Later

- A quote that she cancels by hand leaves its request at `Quoted`, and no list names it.
- Undo Mark paid on a replaced order does not change its request: set it by hand.
- Two open orders of one request can still be made by hand (an old one set back to `Placed`). Quoting refuses then; the nightly check does not look for it.
- Show the shop's price of a bag as a help in the first window.
