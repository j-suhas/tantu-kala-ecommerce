# Rulings: ROB-1, part A

Form: what, why, cost if wrong.

## What exists already (step 1)

| Threat | There | Missing |
| --- | --- | --- |
| R-12 | v2: key check, reference and rows in one lock; a busy lock gives a retryable error and no row (`Saving.gs`) | v1 (`Code.gs`) still records when the lock is busy. Ends with L3-3 |
| R-18 | v2: recipients only from properties, 20 emails kept back (`emailReserve`), marked orders send none, a failed email never fails an order | v1 sends an email for each order without looking at what is left of the day. Ends with L3-3 |
| R-19 | 20 events a call, 2,000 event rows, 200 refused, 1,000 others a day; Log rows older than 90 days go each night | The caps live in the cache, which Google may empty early. Accepted in LLD-06 section 2a |
| NFR-5 | Daily limits for orders, requests, photos | `order.status` is limited for one reference and one phone, not for all together: a robot with a new pair each time makes the script read all of Orders each time. Needs a new number in `Contract.gs` (LLD-05, LLD-06), so it is not built here |

Photos: folder named after the request inside "Tantu Kala photos", file `<id>-photo-<n>`, ID of the file in Uploads (`Uploads.gs`).

## Rulings

1. **Limits: nothing built.** The two gaps of v1 end with L3-3, and the third needs a change of the contract. Cost: until then as it is today.
2. **Backup as one `.xlsx`, with numbers, times and yes/no as such**, not all as text as proposed: a total that comes back as text is no total for the script ("I've paid", Mark paid). Cost: some more lines.
3. **Read back by checksum.** The script opens the zip it made and counts the rows of each tab, then asks Drive for the MD5 of the file it holds and compares it with those same bytes. A download would need the account's token in a web call. To confirm. Cost if wrong: a file that Google holds rightly but cannot open would pass; one try on the test copy shows that.
4. **Log and PriceList are not in the backup.** The price list comes from the site, and a flood in Log (up to 3,200 rows a day for 90 days) would make the file too large. Cost: after a damage the old Log is only in the version history.
5. **Only age removes a good backup, at 55 days** (fix round 1), and only when there is a newer good one. The nightly job looks each night: one made by hand between two weekly ones would else reach about 61 days.
6. **"(not checked)" in the name until it is checked**; removed after a day. Old ones are removed for good, not into the bin. A failed night tries again the next night.
7. **The harness of the tests needs three lines** (`harness.patch`): without it the older tests of the nightly job fail, because the harness knows no zip. The stand-ins are in `tests/gs/drive-kit.mjs`.
8. **The rows with the phone are emptied last**, photos and pieces first. So the phone still leads to the rest after a run that broke off.
9. **More goes than the brief lists:** tracking number, company, email, budget and occasion (free text), and the choices inside `cart`. The review of an erased order loses text and name and is no longer approved (R-57). In Uploads `id` goes too, or the nightly email would ask her for the photo.
10. **An unpaid order becomes `Cancelled`, a request that is New or Quoted `Declined`.** Else the morning email asks her to remind or answer somebody she cannot reach. To confirm. Cost if wrong: a customer who pays after that lands in the list "Says they paid, but the order was closed".
11. **"Not finished" is wider than paid and not delivered:** also `Payment claimed`, a late "I've paid" nobody looked at, and an unpaid order with a payment number. With No, nothing at all is changed (fix round 1).
12. **One reference in rows of two phones:** its pieces, review and photos stay, and she is told. Erasing data of somebody else is worse than a rest she has to look at.
13. **The phone in other rows or tabs of her own is named, not erased.** Only `error` in Log is emptied by itself.
14. **A repeat of the old order message after erasing makes one new order.** Its key is gone, as the brief asks, so the script cannot know it. To confirm. Cost if wrong: the details are back in the Sheet, in an order that closes after 72 hours if nobody pays.
15. **The Log gets a row `erase` with time and references** (R-57), at the start too: they are the way to the emails when the last window is lost.
16. **Photos are found by the name of folder and file**, never by the link in the row, which can be a wrong one after a sort. They are deleted for good, not into the bin.
17. **Receipts and labels** (no task builds them yet): the link stays and she is told. The task that builds them must delete the files here.
18. **Another account is seen by its triggers.** Google shows a script only the triggers of the account that runs it, and the permission is there already. Without a `nightlyJob` of its own both menu items refuse. Cost if wrong: somebody who set up the daily jobs from two accounts is not stopped, and an owner who never set them up has to do that first.
19. **A photo that is not found keeps its row in Uploads and the link in the request.** Cost: after a run that broke off, a photo which that run did delete is named as "not found: deleted before".
20. **The digest names a fall in the number of orders for about a week**, archive tabs counted. The night can copy an emptied tab before she reads the email, so the number from before the fall is kept too (`LAST_BACKUP_ORDERS`). Cost: orders she deleted herself are named for a week.

## Fix round 2

21. **"Back up now" removes nothing.** Only the nightly job does. Cost: with no nightly job, old copies stay.
22. **References of the last backup are kept in properties** (`BACKUP_REFS_1`, …, 8,000 signs each, 40 at most, about 28,000 orders). Reading the file back from Drive would need another permission. An order that is gone is named until the second weekly backup after the one that has it. A reference that does not look like one is only counted. Cost: about 7 properties for 5,000 orders.
23. **Emptied names are not reported.** Erase empties names too, so the number falls for a good reason. A line in the README. Cost: such damage has to be seen by a person within 55 days.
24. **The old Sheet is named on the live copy always**, on the test copy only while there are old orders or their tab. Cost: one paragraph too many for a customer who never used the old shop; it says "who ordered in the old shop".
25. **A row in `Old orders` counts as brought in when Orders has its reference.** Then the window says "delete that tab", otherwise "bring in first". Cost: a reference that another order has counts as brought in; the old Sheet still has that row.
