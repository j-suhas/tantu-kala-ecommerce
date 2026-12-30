# SCRIPT-FIX: handoff

Branch `task/SCRIPT-FIX-orders`, not pushed. Findings with proof: `findings.md`. Choices: `rulings.md`.

## What changed

| Fault | Now |
| --- | --- |
| F1 two windows, one off-site order twice | the window looks once more inside the lock and asks "Is this one more order?" |
| F2 quote cancelled by hand | the next morning its request is `Declined`; Mark paid still makes it `Accepted` |
| F3, F4 a photo without its end, or without picture data (JPEG and PNG) | refused with `INVALID_FIELD`, nothing is kept |
| F5, F6 a chart on a sheet of its own | backup, Erase, Old orders, Quote and the morning email pass it over |
| F7 an old `Code.gs` | the morning email says it, Log has `OLD_CODE`, and the job ends as failed every day until the file is gone |
| F8 dates in tests | compared by their time everywhere in the script's tests; no hidden fault came out; new tests at 23:59:59.999 and 00:00 in India |
| F9 local fake Sheet after a restart | the times come back as times, so orders are found again |
| F10 Mark paid during an erase | the last window names the row in Customers; a second run takes it away |

After the review: an order whose `ref` is empty counts as a twin too, so the window asks. And when the script does not see the tab Orders
among the tabs, Back up now and Erase say so and do nothing, and the morning email has a line about it (`ORDERS_NOT_COUNTED` in Log).

README after the data test (D1 to D5): "Bring back everything" compares the orders that were in the backup and ends with Publish, "Get one row back"
says what is missing, a copied row lists every cell to empty or change, and orders stay in the tab Orders. A twin without a reference is
named by its row, time and total.

No column, route, reply or contract file changed. README: the words of the jobs, and "No order after all?" under Quote a request.

## Not repaired

- A photo that was cut and then closed with a right end mark passes. Seeing that needs a program that draws the picture.
- The lock does not hold back a hand edit or a sort at the same moment. The windows already say so and name Version history.
- The very first order of a new shop can get "try again" while the price list is saved for the first time. Nothing is lost, the second press works.

## To try once at Google (test Sheet only)

After the merge the lead brings the script to the test Sheet once (CLAUDE.md, launch sprint, rule 10). The stand-ins cannot prove
what Google answers for a chart sheet, nor how long 1,000 orders take there.

| Step | Expected |
| --- | --- |
| 1. Make a chart from some cells, menu of the chart, **Move to own sheet**. Then **Back up now** | "The backup is made and checked", and behind "Rows:" stands Orders with the right number: count the rows in Orders without the first one, the titles. The backup must not stop with "cannot find the tab Orders" |
| 2. Set one order to `Payment claimed`, empty the property `LAST_DIGEST`, run `dailyJob` once in the editor | the email comes; Log: `dailyJob`, `OK` |
| 3. Log an off-site order for a made-up customer. **Erase a customer** with that phone, while the chart is there | "With this phone there are 1 order and 1 row in Customers", then "Erased: 1 order and 1 row in Customers"; in both rows name and phone are empty |
| 4. **Log off-site order** in two browser windows, same pieces and phone, both at the last window; OK in one, then in the other | the second asks "Is this one more order?"; after No: one row in Orders, one in OrderItems |
| 5. **Quote a request**, set that order to `Cancelled`, run `dailyJob` | Requests: `status` is `Declined`; the row in Orders unchanged |
| 6. Send a request with two photos from a phone | two rows in Uploads with a `fileId`; both pictures open in Drive |
| 7. Look at `ms` of `dailyJob` in Log | under 360,000: Google gives a run 6 minutes |

Step 4 tries the question itself. The gap of milliseconds behind it (F1) cannot be hit by hand; only the tests prove that.
Delete the chart sheet and the made-up rows afterwards.

## Later (not done, outside this task)

- D6 of `tests/data.md` (nit): a request stays `Quoted` when a run broke off between the new order and `orderRef`, she does not quote again, and the new order expires. `expireRequests_` takes the expired order as one that still counts.
- The example photo in `tests/contracts/request.uploadPhoto.json` is only the first 16 bytes of a JPEG and says "ok". The script now refuses such a photo. Put a whole little picture there; `tinyPhoto` in `tests/gs/harness.mjs` makes one.
- `npm run build` stops without `PUBLIC_API_URL`, because `ordering` is "site". `.github/workflows/ci.yml` has no such address in it, so look whether the build there passes.
- The outbox of the local fake keeps only the plain text of an email, not the designed one.

## Lesson for the lead

**Concept: a check is only as good as the moment it looks.** "Is there such an order already?" was asked before the lock, and the save
came after it. In between, another window can save. So look again once you hold the lock. F10 is the same fault from the other side.

**What to check:** for each "look, then write", ask what can happen in between. And ask of a test tool whether it can fail at all.

**Mistakes made:** my first run of 20,090 pairs found nothing for the off-site window. The tool had used up its own answers and never got
as far as saving. That it missed a fault we knew gave it away. And `toMatchObject` passed for any two dates of the script, so some tests
looked exact and were not. See a test fail once before you trust its pass.
