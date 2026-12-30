# SCRIPT-FIX: test of the record (tk-test-data)

Branch `task/SCRIPT-FIX-t-data`, cut from 1a8e176. Model: Opus 5.6. Only the stand-ins (`tests/gs/harness.mjs`, `drive-kit.mjs`), made-up
people. No real Sheet, no test shop started. No script code changed.

**Result: no fault in the script that loses or doubles an order. One Major in the README: "Bring back everything" loses what happened to
orders after the backup.**

## Findings

### D1, Major: "Bring back everything" loses payments and parcels, and no email says so
README, Backup, "Bring back everything", steps 5 and 6. Step 6 names only orders that came **after** the backup. Orders that were
already in it get their old status back, and the steps do not say so.

1. Orders A (`Paid`), B and C (`Placed`). Back up now.
2. One day later: Mark shipped for A, Mark paid for B with number N.
3. Three days later follow the steps with that backup.

| Expected | Seen |
| --- | --- |
| the shop goes on where it was, or the README says what to compare | A is `Paid` without a tracking number, and Mark shipped makes a second parcel. B is `Placed` without its number, and the next morning it stands under "Closed since the last list, because nobody paid", for which the README says to do nothing. N is accepted for order C. No nightly email |

The file of step 4 has all of it, so a sentence is enough: compare `status` to `consignment` of each order with that file, and `Requests` too.
Also missing there: an older **Publish log** stops every build until **Publish** is chosen (`PUBLISH_LOG`). The site stays as it is.
Proof: `readme-recipes.test.mjs`, first group.

### D2, Minor: "Get one row back" gives the row of the day of the backup
- "I've paid" that came after the backup is gone, so the line "Says they paid, but the order was closed" does not come.
- A paid order is missing in **Customers** when that customer was counted while the row was away. Mark paid once more puts it right; the README does not say so there.

Found by the month (seeds 3 to 6 and 102 to 105), then made small. Proof: `readme-recipes.test.mjs`, second group.

### D3, Minor: a copied row keeps the note and the gift message of the first customer
README, "To write down another order you can copy a row", names channel, name, phone, address and amounts. Left as they were: `note`, `giftMessage`,
`giftWrap`, `pincode`, `city`, `state`, and `personalisation` in OrderItems. So the card of one customer can go out with the order of another. And
Erase a customer for the first one leaves that text in the copy and does not name it.
Proof: `readme-recipes.test.mjs`, third group.

### D4, Minor: old orders moved to an archive tab
The README does not say that orders must stay in **Orders**. After rows were moved to a tab "Orders archive 2026": their payment number is
accepted for another order, and at the next Mark paid **Customers** counts them no more. With such a name the morning email says nothing. With
another name of the tab it says "Orders are gone". Proof: `readme-recipes.test.mjs`, last test.

### D5, Nit: a twin without a reference
The window begins ", from the same phone with the same total", and after No it says "it is there as ." (`Offsite.gs`, `isOneMore_` and
`saveDraft_`). The question itself comes, and No saves nothing. "The order in row 5" would help her.

### D6, Nit: a request can stay `Quoted` for good
Quote again at another price, and Google fails between saving the new order and writing `orderRef`. She does not choose Quote a request again, as
the window asks. The new order expires: orders `Cancelled` and `Expired`, request still `Quoted` after 20 mornings, because `expireRequests_`
takes an `Expired` sibling as alive. Seen by setting `orderRef` back by hand; the fault itself was not played.

## What held

| Area | What was done |
| --- | --- |
| Photos | 29 kinds of whole files: quality 1 and 100, progressive, mozjpeg, restart markers, 1 by 1, 4000 by 4000, grey, CMYK, profiles, PNG with alpha, 16 bit, interlaced, palette. All kept byte for byte. One of 97% of the limit passes, one over it does not. Each cut at 40 to 400 places and at its last 40 bytes, or half filled with 00 or FF: refused. WebP, GIF, AVIF, TIFF, empty: refused. Photos with EXIF: refused, as R-40 wants |
| Photos of browsers | 160 files of `canvas.toBlob` and 22 of the page's own `prepare()`, Chromium and WebKit, sRGB and P3: the only ones refused were 10 files over 400 KB, and none of those came from `prepare()` |
| Off-site windows | a second window, or the customer on the site, at each call of the first window, Yes and No; three windows; lock busy; Google failing at each call of the save, with and without a twin; twins with 6 odd references. Never a second row without a question, never an order lost |
| The month | 14 runs of 28 or 34 days (New Year, 29 February). The one that was counted had 305 orders. Site, list price, own price, wrap, choices, quotes, paid, shipped, refund, cancel, expire, erase, backup, a row got back, both jobs, chart tab, own tabs, sorted and filtered tabs. At the end of each day every status, amount, customer, request and order email was the same as in the record; every morning email line by line; each backup cell by cell |
| Midnight | 23:59:59.000, 23:59:59.999, 00:00:00.000 and 00:00:01 of New Year, 29 February and 1 March, and windows open over midnight: day of the reference, `createdAt` and last day fit together |
| Emails | Marathi, family emoji, HTML, formula text: amounts and words the same in both parts, only tags of the script, no name, phone, address, pincode, note or message, also when typed in the wrong field |

The tests were tried on planted faults. The month caught 7 of 8: a wrong day in a reference, wrong delivery in the email, wrong last day, wrong
times in the backup, a refund that stays counted, a wrong status of a request, an `ownerNotes` that is not erased. 73 hours in place of 72 got
past it; `dates.test.mjs` has that edge. The first version of the window test missed a planted
fault; it was made stricter, and now 5 tests fail with it.

## Tests

| File | Seconds |
| --- | --- |
| `tests/gs/photo-files.test.mjs` | 15 |
| `tests/gs/offsite-windows.test.mjs` (`OFFSITE_STEP=1` tries every call) | 34 |
| `tests/gs/year-end.mjs`, `year-end.test.mjs` (`YEAR_SEEDS="2 3"` for more) | 19 |
| `tests/gs/email-parts.test.mjs` | 1 |
| `tests/gs/readme-recipes.test.mjs` | 1 |

39 tests pass. Two of them are `test.fails`, for D1 and D3: they turn red when the README says it, and then lose the `.fails`.

## Not covered

- Google itself: a real chart sheet, pasting with Ctrl+Shift+V, run times, how Gmail shows the HTML.
- Photos of a real iPhone or of Firefox: neither is on this laptop. A photo that was cut and then closed with a right end mark passes (known).
- A sort or a hand edit in the middle of a write, moving the old orders, Publish at the turn of the year, more than one mailbox.
- The local test shop (slot 24) was not started; its own 50 tests in `tests/uat` pass.
- The month got a row back only when it had not changed since the backup: the other case is D2.
