# Rulings: OPS-MENU part A

1. Ruling: Customers is worked out again from all paid orders of the phone, not added to. Why: twice, two owners, or a fault between two writes then counts nothing twice, and one more press repairs a fault. Cost if wrong: when paid orders are deleted from Orders, the next Mark paid of that phone lowers its total. **MIG-1 must bring old orders into Orders, not only totals into Customers. Lead: please confirm.**
2. Ruling: the name in Customers is that of the newest paid order. Why: marking an old order late must not bring an old name back. Cost: one line.
3. Ruling: a UPI number is exactly 12 digits; an app's longer ID is refused. Why: one payment could otherwise come in twice under two names. That UPI numbers have 12 digits is from my own knowledge, not looked up. Cost: one rule in `readPayment_`.
4. Ruling: other payments are `cash`, `bank`, or `bank` with a reference of 8 to 30 signs. The reference is checked for reuse too, `cash` and `bank` alone are not. Cost: a repeated transfer typed as `bank` alone is not noticed.
5. Ruling: one payment for two orders is refused, as R-07 says. The owner notes the second one as `bank`. Cost: one more word in a cell.
6. Ruling: Mark paid refuses an order whose amounts do not add up. Why: the owner compares the shown total with the money (R-08). Cost: she repairs the amounts first.
7. Ruling: an order set to `Paid` by hand can be shipped; the window says that no payment number is there. Why: the brief says from `Paid`. Cost: one line to refuse it.
8. Ruling: the built-in courier is India Post with its start page and no link with a number: no template was checked (OPS-8). "Another courier" takes a name and gives no link. Cost: one row in Settings.
9. Ruling: `couriers` is JSON text in one Settings row, like the offers, until PB-2. One mistake and the whole list is unused, and window and nightly check say so. **The hosts (India Post, DTDC, Delhivery, Blue Dart) are my list. Lead: please confirm.** Cost: one list.
10. Ruling: by hand, `paidAt`, `shippedAt` and `deliveredAt` are only filled when empty; `statusAt` always. A pasted block that holds `statusAt` keeps its own. Why: a slip back and forth must not destroy a time, and old values must be able to go back. Cost: a row copied whole keeps an old `statusAt`; the README says to choose the status again.
11. Ruling: 72 hours means more than 72 hours, as the LLD says. An order whose time or quote date cannot be read never expires; the nightly check names it. Cost: one sign.
12. Ruling: ten orders for each hold of the lock, three minutes in all. Why: a customer waits 10 seconds at most for the lock. Cost: two numbers.
13. Ruling: `LAST_DIGEST` moves only after an email went out, so not on a day without lines. Without it, or with a time still to come, the list starts 7 days back. Two more properties: `LAST_DIGEST_REFS` (orders of the last 10 minutes, so that none is missed or named twice) and `SKIPPED`. Cost: some lines twice.
14. Ruling: at most one digest a day. Why: a trigger from a second account would send it twice. Cost: for a second test on one day, delete `LAST_DIGEST`.
15. Ruling: lists stop at 30 lines, new orders at 300 (the most orders of one day). Why: a new order that is cut would never be named again. Cost: two numbers.
16. Ruling: the email has no city, although B-2 allows it. Why: a customer types it. Cost: one word a line.
17. Ruling: refused messages are kept in a property at 23:30, because the cache forgets them at midnight. So the numbers are those of closed days, "at least". Cost: the last half hour is not counted.
18. Ruling: the nightly list comes again when anything in it changes, or after 7 days. Cost: one number.
19. Ruling: orders with channel `legacy` need no payment number in the nightly check. Why: v1 had none. Cost: one condition.
20. Ruling: a job that fails ends with an error after its Log row. Why: Google then writes to the account that made the trigger, also when our own email is what failed. Cost: an extra email.
21. Ruling: if protecting a new tab fails, the tab is still made and the message names it. Why: a warning is only a help. The local fake has no protection, so it takes this way. Cost: none seen.

## Confirmed by the lead, 24 Dec

Rulings 1, 3, 5, 9 and 14 stand. MIG-1 has the note of ruling 1; the courier list is a row in DEFAULTS.md.

## Fix round 1

Ruling 15 is replaced by 24. Ruling 4 now also takes words around a bank reference in a cell typed by hand.

22. Ruling: a run of 12 digits counts only when no other digit touches it; with no such run, digits with spaces or dashes between them count as one. Two different numbers in the window are asked again, a longer number too. In a cell, each number counts. Why: 12 digits cut out of a longer number would block an honest payment. Cost: one rule in `upiNumbers_`.
23. Ruling: after Undo the customer's row stays in Customers with 0 orders and its name, and an `Accepted` request is `Quoted` again. Why: the first order and channel are still true. Cost: a customer with 0 orders in the tab.
24. Ruling: new orders, reminders, closed orders, ending quotes and faults are never cut. An email over 60,000 signs goes out in parts. Why: Google refuses one that is too long, and then no line would arrive. Cost: when one part fails, all come again the next day.
25. Ruling: the list is called "Closed since the last list, because nobody paid", not "Closed today". Why: after two mornings without an email "today" would be untrue. An order she set to `Expired` by hand is in it too. **Lead: please confirm the title.**
26. Ruling: a phone corrected later is a README line (Undo, correct, Mark paid), no automatic repair. Why: a repair would have to guess which row of Customers was meant. Cost: when she forgets, the order counts for the old phone, and for both after another Mark paid.
27. Ruling: the night knows a copy with old times by a `createdAt` that is the same, to the millisecond, as that of an order from the site. Why: she types whole minutes, the site saves milliseconds. Cost: a copy of an order she wrote down herself is not noticed.
28. Ruling: every morning each `Quoted` request whose order is `Expired` is set, not only those of today. Why: that also repairs an earlier fault. Cost: a request she keeps at `Quoted` by hand while its order is `Expired` is set the next morning.
29. Ruling: Mark paid that only adds a number asks for amounts that add up, like every Mark paid. Why: the amount goes into Customers. Cost: she repairs the amounts first.

Confirmed by the lead: 22 to 29.

## Fix round 2

30. Ruling: a refund is only `Cancelled` by hand. The daily job takes the order out of the Customers totals: it looks at the customers of orders that have a number and are not paid, and writes only a row that is wrong. Why: she has no step to forget, and Undo and Mark paid keep one meaning each. Cost: the totals are late by up to a day.
31. Ruling: `Expired` with a number is treated the same in the totals and the number stays used, but the night still names it, with three steps (paid, sent back, mistake). Why: only a hand can make it, and it does not say what happened to the money. Cost: one line in an email.
32. Ruling: when an order has a number and is not paid, only the same payment goes through Mark paid. If the cell holds two numbers, one of them is not enough. Why: the other would be free. Cost: Undo first.
33. Ruling: a customer who pays again after a refund gets a new order row. Why: the row can hold one payment, and the old one must stay used. Cost: one copied row.
34. Ruling: the customer's own phone is also refused after `bank`, and with 0 in front. Only in the window: a number typed into the cell by hand is not compared with the phone. Cost: one more list in the night.
35. Ruling: a payment that came late and is sent back goes through Mark paid first, then the refund. Why: else its number is noted nowhere. Cost: two steps for her.
36. Ruling: each list of the night now ends with its step. Cost: longer titles.

Confirmed by the lead: 30 to 36.

## Fix round 3

37. Ruling: the daily job looks at the customer of every `Cancelled` order, not only of those with a number, and of closed or reopened ones that show a payment. Why: "a cancelled order is never counted" has to hold as she would say it. Cost: some more comparing, no more reads.
38. Ruling: each refusal that leads to Undo names the way back to the old status too, also for `In making`. Why: Undo leaves the order open, and an open order that was sent looks unsent. Cost: longer sentences. Mark shipped itself does not refuse an order with a `shippedAt`: the texts warn.
39. Ruling: two numbers in one cell go through Mark paid when both are typed, and the cell stays as it is. Why: then "only the same one goes through" is true. Cost: one function.
40. Ruling: `Cancelled` with `paidAt` and no number is named by the night, not for channel `legacy`. An order that went from unpaid to `Delivered` by hand and then to `Cancelled` has no `paidAt`, so it is not named; it is not counted either. Cost: one condition.
41. Ruling: Undo's last text shows the number it took out, and its window counts a wrong phone as a mistake. Cost: one sentence.
42. Ruling: Mark paid asks "Did you send it back? Then go on only for a refund: right after this, set the status to Cancelled", not a plain "not sent back". Why: the night and the README send her to Mark paid for a refund whose number is missing, and a plain no would stop that road. Cost: one sentence.
43. Ruling: money sent back without Mark paid (paid twice, wrong amount) is noted in `ownerNotes`, and the script does not check it. Why: the row has one place for a payment, and that is for the right one. Cost: only the README keeps her from using that number again.
44. Ruling: the customers of refunds are put right ten for each hold of the lock, until 4 minutes after the start (expiry until 3), then `CUSTOMERS_NOT_ALL` and the next morning. Why: customers wait 10 seconds at most, and the email needs the rest. Cost: two numbers.

# Part B: Quote a request

45. Ruling: `key` of such an order is `quote:RQ-…:n`, not empty as LLD-06 said. Why: without it nobody can tell, after a run that stopped half way, that the order is there, and the request would get a second one. A stranger cannot send such a key: its form is refused. Cost if wrong: one column value. **Lead: please confirm, `patches/lld-06-quote.patch`.**
46. Ruling: `channel` is `website` for a request that came through the site (it has a `key`); for one she wrote down herself the window asks. A second quote keeps the first one's. Why: METRICS sets it automatically for the site. Cost: one line. **Lead: please confirm.**
47. Ruling: quotes do not count for the 300 orders of a day, also not in the digest. Why: that limit is for strangers (ruling 11 of L6-1). Cost: one condition.
48. Ruling: the old order is closed first, then the new one is saved, then the request changes, all in one hold of the lock. Why: a stop in between leaves at most one open order. Cost: for that moment the old link is closed and there is no new one; the window says to choose the item once more.
49. Ruling: an order she cancelled by hand, without a payment, gets a new order and link, also at the same price. Why: the customer may know that the old one is over. Cost: one condition.
50. Ruling: a cancelled order with a payment noted (a refund) is not quoted again: Log off-site order. Why: the row must stay used (ruling 33). Cost: she types the order once more.
51. Ruling: for a second price, name, phone and address come from the old order. Why: the README sends her there to correct them. Cost: a correction made in Requests after the first quote is not seen.
52. Ruling: an order in `orderRef` that was not made by this item stops it. Why: a slip in that cell could otherwise cancel the order of another customer. Cost: she empties a cell.
53. Ruling: the same price renews the order only if its row still adds up; otherwise it is cancelled and a new one is made (R-08). Cost: a new link.
54. Ruling: no price of the shop is shown for a bag. Why: LLD-06 asks for her price only, and the site may be down. Cost: she looks it up in the shop. In the list "Later".
55. Ruling: another order of this phone from the last 24 hours is named in the last window and stops nothing. Cost: one line.
56. Ruling: **Make payment link** on a closed order of a request sends her to Quote a request, not to typing a new last day. Why: LLD-06 section 4, and the request would keep the old date. Cost: one condition.

**Lead, 26 Dec:** 45 to 56 confirmed, and the patch for LLD-06 is applied. Known and later: a quote cancelled by hand leaves its request at Quoted; the shop's own price of a bag is not shown.

Confirmed by the lead: 45 to 56.

## Part B, fix round 1

57. Ruling: the number in the key is the highest one that can be seen, plus 1. Seen are `key` and `ownerNotes` of every row in Orders, and every cell of each tab that is not one of the ten (an archive, or any tab of hers). The reason of an order holds the number now: "quote 2 for RQ-…". Why: a row that comes back must not meet its twin. What is left: when the row with the highest number is deleted for good, or erased, and no other cell holds that number, it is used again. That does no harm by itself. If she then brings the row back from Version history, two rows have one key, and ruling 59 names both. Cost: one read of each such tab for each new order.
58. Ruling: a refund counts only when no other order of the request is left that is not `Cancelled`. Then ruling 50 holds. Cost: one condition.
59. Ruling: two rows with one key, or one reference in two rows, stop the item before the first question, also for an old cancelled order of the request. The text names the rows by number and, when it can be seen, which one is not the copy. Why: a guess could touch the order of another customer. Cost: she repairs a copy she might have left as it was.
60. Ruling: Mark paid names the other open order before and after, and changes nothing by itself. It also says to set the request to `Accepted` when the request names another order that is closed. Why: only she knows whether both were paid. Cost: two steps for her.
61. Ruling: when the other order says `Payment claimed`, the window asks for its payment first: Mark paid, then `Cancelled` as a refund. Why: cancelling it at once would lose money that came twice. Cost: one sentence.
62. Ruling: Erase names what belongs together in both directions (request, orders, older orders of the same request), also the row in Customers that the wrong phone got, before she types the phone a second time and in the last window. It shows no phone. Why: after Erase the keys that join them are gone. Cost: a copied row that kept its key is named too, and she says no.
63. Ruling: Make payment link sends her to Quote a request only if that request is still in Requests. Otherwise a new last day, as for her own price. Cost: one read.
64. Ruling: many spaces become one in all windows with the name of a customer, not only in those of the quote. Cost: one function.

**Lead, 26 Dec:** 57 to 64 confirmed, and the second patch for LLD-06 is applied. Known and later: Undo Mark paid on a replaced order leaves its request as it is.

## Part B, fix round 2

65. Ruling: when two rows of one request have the same key, Mark paid saves the payment and says only that: which two, that one is a copy, and to empty its key. It says nothing about cancelling until that is done (R-08). When the first row is gone and only the phones differ, it asks her to compare first. Cost: Mark paid once more to see the rest.
66. Ruling: a number in a key has at most six digits; a longer one is a slip and is not read. After 999999 the first free number is taken. Cost: one number, `LAST_NUMBER_`.
67. Ruling: an order that only the number of the request leads to, with another phone, is refused: she types the order in `orderRef`, or gives the request a number of its own. After a run that stopped half way the phones are the same, so it goes on. Cost: one step when she corrected a phone in only one row and emptied `orderRef`.
68. Ruling: a tab that cannot be read is left out when the number is looked for. Cost: ruling 57, what is left.

**Lead, 26 Dec:** 65 to 68 confirmed. Later: Erase and the backup read all tabs too; whether a chart on its own sheet stops them is not checked.
