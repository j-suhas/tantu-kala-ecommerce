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

---

# Round 2: findings C3 to C11 of the deep test

Branch `task/SCRIPT-FIX-round2`, not pushed. Tests: `tests/gs/script-fix-2.test.mjs`.

Seen on commit cf578b7: `npm test` 5449 passed, 1 todo (150 files), `tests/uat` 50 of 50, the build and all `check:*` passed. The record models of a
month, a year's end and three weeks of quotes know the new lists and windows (5, 3 and 16 seeds tried).

| Finding | Now |
| --- | --- |
| C3 no address | Mark paid says it before and after the payment. The morning email has the list "Paid, but there is no address" for orders made from a request, each day until they are shipped. Mark shipped shows the order and asks; No changes nothing |
| C4 request `Declined`, order still open | the morning email has the list "Declined, but the customer can still pay" and says what to set. Nothing is cancelled by the script. That customer gets no reminder line |
| C5 both quotes paid | Mark paid says "Another order of this request is already paid: ...". With another phone it says: compare first |
| C10 Marathi digits | read as digits in every window and in phone, quantity and tracking number of the Sheet; Erase a customer finds them in notes too |
| C11 no tabs | "Take orders on the site" refuses, names the tabs and the menu item. For a changed first row it names Version history |
| C6, C7, C8, C9 | the guides are outside my scope: the exact new text is below |

README of the script: Check it, Quote a request, Mark paid, Mark shipped, the list of the morning email. No column, route, reply or contract changed.

## For the site (not in my scope)

- C10, the form: `src/lib/form-checks.ts`, `checkField`, case `phone` (also `pincode`), used by the request forms and the checkout. `latin()` in
  `src/components/request/rules.ts` already turns the digits for "How many": move it to `form-checks.ts` and use it there before the check, so that the
  value that is sent has them too.
- `tests/unit/guide-examples.test.ts` allows one `js` block without a name in ADD-CONTENT. So the example for C8 stands in the table and not in a block.
- `LAUNCH-CHECKLIST.md`, step 11, "It worked when": the words "after the Settings tab is filled in (GO-LIVE-SHEET, step 5)" behind "Check finds nothing" make it plain.

## To try once at Google, round 2 (test Sheet only)

| Step | Expected |
| --- | --- |
| 1. Send a custom request from the test site, **Quote a request**, then **Mark paid** for its order | the window says "There is no address in this row", before and after |
| 2. **Mark shipped** for it, answer **No** | nothing changes in the row |
| 3. Quote another request, set it to `Declined` in Requests, empty `LAST_DIGEST`, run `dailyJob` in the editor | the email has both new lists, one line each; both rows in Orders are unchanged |
| 4. **Log off-site order** with the phone typed in Marathi digits | the row in Orders has +91 and ten plain digits |

C11 needs a Sheet without tabs. It is only worth trying when the live Sheet is new: **Take orders on the site** before the tabs are made shows an error with their names.

## Lesson for the lead, round 2

**Concept: an empty cell can mean two things.** "No address" is "the customer comes for it" in one form and "nobody asked yet" in the other. The
script knew only the first. **What to check:** where two ways lead to the same row, ask what an empty cell means in each.
**Mistake made:** a fake window in my test always gave the same answer, so a question that comes again until it is right never ended. Give a fake
window its answers once, then close it.

## New text for the guides

### `docs/v2/guides/ADD-CONTENT.md`

**C7, section "A personalised piece".** Replace

````text
**The shop then shows:** today, an ordinary "Made to order" product. The questions are checked but not shown, so do not publish a piece that depends on an answer yet.

Choosing personalisation in the shop: Arrives with L3-1
````

with

````text
**The shop then shows:** a "Made to order" product with your questions above "Add to cart". A `text` question is a box with the longest answer under its label. A `choice` question is a list to pick from. The customer has to answer all of them before the piece goes into the cart.

You find the answers under the piece in the cart, in the Google Sheet (tab **OrderItems**, column `personalisation`) and in the email about the order.
````

**C8, section "A collection", in the table.** Replace

````text
| `query` | needed | Which pieces: `types`, `occasions`, `tags`. A piece must match each one you fill in. Inside one list, any match counts. | `{ tags: ['evil-eye'] }` |
````

with

````text
| `query` | needed | Which pieces: `types`, `occasions`, `tags`. A piece must match each one you fill in. Inside one list, any match counts. Write types and occasions here **without** `type:` or `occasion:` in front. | `{ types: ['rakhis'], tags: ['evil-eye'] }` |
````

**C9, section "A product", in the table.** Replace

````text
| `size` | optional | Size in words. | `"4 cm wide"` |
````

with

````text
| `size` | optional | Size in words. Without it customers read `[OWNER: size]` on the product page. With `showOwnerMarkers: false` in `src/config/site.mjs` the page leaves the line out. | `"4 cm wide"` |
````

### `docs/v2/guides/GO-LIVE-SHEET.md`

**C6, at the end of step 5 "Make the tabs", before "## 6. Copy the old orders over".** Add

````text
### Fill in the Settings tab

The new tab **Settings** has only its titles. Without the rows below, **Check** names every one that is missing, and **Publish** sends nothing.

1. Open `src/config/settings.mjs` on GitHub. It has the values the shop uses today.
2. Make one row for each line of this table: the name in `key`, the value in `value`. The values here are those of 31 December 2026. Has one changed in the file since then? Then type the new one.

| `key` | `value` |
| --- | --- |
| `shipping.standard` | `89` |
| `shipping.freeAbove` | `599` |
| `giftWrap.fee` | `30` |
| `giftMessage.maxLength` | `500` |
| `cart.bulkPitchQty` | `10` |
| `cart.quoteAboveQty` | `25` |
| `offers.auto` | `[{"minGoods":500,"percentOff":20,"label":"20% off full-price pieces, on orders of ₹500 or more"}]` |
| `offers.codes` | `[]` |

Copy the text of `offers.auto` whole, with its brackets and straight quotes. For no offer type `[]`. What each value means and
its limits are in `apps-script/README.md`, "The Settings tab".

3. Choose **Tantu Kala → Check**.

It worked when: Check says "No mistakes found". Do not choose **Publish** yet: the launch checklist says when.
````
