# Review: OPS-MENU part A

tk-security (Opus) at 7b16f94: 1 Major, 4 Minor, repaired in 65bdf9b and 5262e12.
tk-reviewer (Opus) at 2ebde5c: changes needed. Rulings 30 to 36 agreed (30 with point 2, 35 with point 3). Open, for fix round 3 (the last):

1. **Major.** Undo on a shipped order can end in a second parcel: every text says "set it to Paid, then Undo", none says to put the old status back (Paid.gs 36, 68, 107, 114, 227; Scan.gs 116, 121; README 154). When `shippedAt` is filled, the last text of Undo and of Mark paid adds "It was shipped already: after Mark paid, set the status back to Shipped or Delivered." README the same, and "back to Cancelled" for a cancelled order. One test that starts from `Shipped`.
2. **Minor.** A refund of an order set to `Paid` by hand, without a number, is noticed nowhere (Paid.gs 349, 370; README 161 to 163). README Refund starts with "`paymentRef` empty? Choose Mark paid first". The night names `Cancelled` with `paidAt` but no number. README 111: "before you choose Mark paid".
3. **Minor.** LLD-06 line 253: found means Mark paid first, then the refund.
4. **Nit.** LLD-06 line 356: `SKIPPED` holds the counts of refused messages.
5. **Nit.** Paid.gs 128: with two numbers in the cell the window's advice does not work when both are typed.
6. **Nit.** README 156 to 157: "If you correct the phone first, ...".
7. **Nit.** handoff.md line 7 names a patch that is applied and gone.

Verdict: request changes
