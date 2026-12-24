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
