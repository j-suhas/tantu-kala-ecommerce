# Rulings: MIG-1

## Old column to new column

Written by `appendOrderRow_` in `Code.gs`. The same 15 names stand in every version since 14 July (the first one of that day had 11).

| Old | New | How |
| --- | --- | --- |
| Timestamp | `createdAt`, `statusAt` | text `30 Jul 2026, 01:49 AM` (also with `(server time)`), or the date Sheets made of it, as India time |
| Order Ref | `ref` | trimmed, capitals, without `#`; must be a reference of the contract |
| Items, Item Count | OrderItems `name`, `qty`, `unitPrice`, `lineTotal` | split only when every line can be read and price and count add up; otherwise whole in one `name` |
| Subtotal (INR) | `itemsSubtotal` | whole number |
| Coupon | `offerLabel`, `discount` | `20% (-100)` or empty |
| To Pay (client) | `total` | `delivery` = total less (subtotal less discount), 0 to 500 |
| Verified Total, Match? | `ownerNotes` | only for MISMATCH |
| Name, Address, Pincode, Note | the same | as text; city and state stay in `address` |
| Phone | `phone` | `wholePhone_`, saved as +91 and ten digits |
| Status | `status` | table `OLD_STATUSES_`, in the guide |
| other columns | `ownerNotes` | title and value |
| none | `channel` `legacy`, `giftWrap` false, `wrapFee` 0 | |

## Rulings

1. Ruling: the daily job never closes an order with channel `legacy`, and the digest lists none. Why: the brief forbids both on the first night, and many old statuses may be behind. Cost if wrong: an unpaid old order stays `Placed` until the owner acts; the guide says so. **Lead: please confirm.**
2. Ruling: `statusAt` is the time of the order. Why: the old Sheet has no other, and `order.status` needs one. Cost: a customer who looks up an old order sees that day as "updated".
3. Ruling: `paidAt`, `shippedAt`, `deliveredAt`, `claimedAt`, `paymentRef`, `slug`, `pieces` and `units` stay empty. Why: not in the old Sheet, so never guessed. Cost: a dashboard by day of payment or by product type has to leave `legacy` out or use `createdAt` and `name` (METRICS).
4. Ruling: `total` is what the customer was asked for, also when the old script said MISMATCH; the other total goes to `ownerNotes`. Cost: one line.
5. Ruling: a row without a reference stays out; the script makes none up. Why: with a made-up one a second run could not know it again. The owner types one in the old Sheet. Cost: some typing.
6. Ruling: equal rows with one reference are one order (the old script wrote a double tap twice). Different ones all stay out, named by row. Cost: one look by the owner.
7. Ruling: an order counts as there when `ref`, `createdAt` and `total` fit. A reference that is there in any other way is never written. Why: Erase empties name and phone but keeps these three. Cost: none seen.
8. Ruling: `PAID` and `VERIFIED` by hand mean `Paid`, `DISPATCHED` means `Shipped`; any other word stays out. **Lead or Suhas: please confirm the table.**
9. Ruling: only customers with a paid order get a row in Customers, as with Mark paid.
10. Ruling: `firstOrderAt` in Customers moves to an earlier paid order only when that order is `legacy` (`customerTotals_`). Why: an old order can come in after a first one in the new shop. For every order I tried first, and the month test refused it: there the first day stays. `channelFirst` of a row that is there stays. Cost: one condition.
11. Ruling: the copied tab must be called `Old orders`. Why: "Copy of Orders" is another name in another language, and Google refuses the name twice, so an older copy cannot be mixed up. Cost: one rename.
12. Ruling: 50 rows in one write (`addRowsAtOnce_`), not `appendRow`. Why: 1,500 orders would take several runs. It writes by place, so a row typed at the end in that second can be overwritten; the window asks her not to work in the Sheet. Cost: one function.
13. Ruling: first set-up refuses while `V1_ENABLED` is true in the copy. Why: R-59, an old page must get no ok from the new address. **Lead: please confirm; until the old path is taken out, Suhas changes that one word (guide, step 3).**
14. Ruling: first set-up also refuses when a tab is missing while others hold rows. Why: an empty Orders tab in place of a lost one would hide the loss.
15. Ruling: in `fillNewTab_` the first row is written last. Why: a fault in between left a tab that counted as made, without date format and status list. The test Sheet gets the same.
16. Ruling: the old tab is not a second file but a copied tab: no new permission.
17. Ruling: `LLD-06` section 9 also names the off-site log (IN-12). It is not brought along: the brief does not have it and no column layout is known.

## Fix round 1

18. Ruling 7 is changed: when two different old rows share reference, time and total, the phone tells which one is in Orders. The other one is named and never written.
19. Ruling: "Finished" stands only when every order of the old tab is in Orders once, with the same sum. An order whose total was corrected in the new Sheet is therefore named on each run ("leave it"). Why: the script cannot tell a correction from another order. Cost: one known line in the window.
20. Ruling: order of "further on": Placed, Payment claimed, Expired, Paid, In making, Shipped, Delivered, Cancelled. An order that is Cancelled in Orders is never named: a refund in the new Sheet leaves `PAID` in the old one for ever. Cost: one list.
21. Ruling: a status word that is not in the table is named for an order that is in Orders already, too.
22. Ruling: all three menu items stop in a Sheet whose tab `Orders` has the first row of the old shop. A copy that was not renamed and is called `Orders` gets the same text; the guide says what to do then.
23. Ruling: a formula in one of the 15 columns keeps the row out; in a column of her own it counts as what it shows.

## Fix round 2

24. Ruling: two old rows that differ only in the status, or in a column of her own, are one order once it is in Orders; the row that is further on is named. Before it is brought in they still both stay out: the script does not choose a status. Cost: one correction by the owner.
25. Ruling: another tab with the old first row stops "Finished" and is named. `Orders v1` is not: the old path of the test copy writes there.
