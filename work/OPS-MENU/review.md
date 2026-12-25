# Review: OPS-MENU part A

tk-security (Opus) at 7b16f94: 1 Major, 4 Minor, repaired in 65bdf9b and 5262e12.
tk-reviewer (Opus) at 2ebde5c: changes needed. Rulings 30 to 36 agreed (30 with point 2, 35 with point 3). All seven are repaired in b9ecaa5 (fix round 3):

1. **Major.** Undo on a shipped order can end in a second parcel: every text says "set it to Paid, then Undo", none says to put the old status back (Paid.gs 36, 68, 107, 114, 227; Scan.gs 116, 121; README 154). When `shippedAt` is filled, the last text of Undo and of Mark paid adds "It was shipped already: after Mark paid, set the status back to Shipped or Delivered." README the same, and "back to Cancelled" for a cancelled order. One test that starts from `Shipped`.
2. **Minor.** A refund of an order set to `Paid` by hand, without a number, is noticed nowhere (Paid.gs 349, 370; README 161 to 163). README Refund starts with "`paymentRef` empty? Choose Mark paid first". The night names `Cancelled` with `paidAt` but no number. README 111: "before you choose Mark paid".
3. **Minor.** LLD-06 line 253: found means Mark paid first, then the refund.
4. **Nit.** LLD-06 line 356: `SKIPPED` holds the counts of refused messages.
5. **Nit.** Paid.gs 128: with two numbers in the cell the window's advice does not work when both are typed.
6. **Nit.** README 156 to 157: "If you correct the phone first, ...".
7. **Nit.** handoff.md line 7 names a patch that is applied and gone.

tk-security, second look at 2ebde5c and b9ecaa5: approve, R-07 and R-28 closed. Its three small points are done in f242949. The lead read the hand-back of round 3; no reviewer has read f242949.

Rulings 1 to 44 confirmed by the lead.

For MIG-1: bring the old orders into Orders **before** these jobs run on the live Sheet, else they take old customers out of the totals.

Sentences for SECURITY.md: "T1: a payment number stays on its order after a refund and is never accepted for another order; only Undo of a mistaken Mark paid frees it." "T2: the nightly check finds totals that do not add up, not a consistent change of discount and total." "T10: the script may manage its own time triggers (`script.scriptapp`); no web action reaches that code."

Verdict: approve

# Part B, "Quote a request"

tk-security (Opus) at cbe86b5: 4 Medium, 3 Low, repaired in fix round 1 (5622fe9). Second look at fd80066: those are closed; 1 new Medium, 3 new Low, repaired in fix round 2 (45df8b9). The lead read the changes of round 2 line by line; no reviewer has read them. No High at any time. Rulings 45 to 68 confirmed.

Verdict: approve
