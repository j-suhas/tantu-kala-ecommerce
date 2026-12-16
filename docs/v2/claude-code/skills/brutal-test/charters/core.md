# Core check — every tester, every run (the overlap on purpose)

Mission: one real order, end to end, and prove the money and the record are right.

1. Fresh browser (no storage). Home → a product → add 2 → cart → checkout.
2. Note every amount shown: unit price, discount, subtotal, coupon, shipping, **final total**.
3. Fill valid details (name starting `UAT-`), submit. Pay screen: the UPI amount and the QR/
   intent link must equal the final total exactly (hard rule 5: the total never changes after
   recording).
4. Fake sheet (`/api/state`): one new row, `To Pay (client)` = final total, `Match?` = `YES`,
   status `NEW`; one email in the outbox with the same total and order ref.
5. Tap "I've paid" → the row becomes `CLAIMED PAID`; tapping again changes nothing else.
6. Recompute the total by hand from `/pricing.json` (ceil discount → highest coupon tier →
   shipping rule). Any 1-rupee difference is a Blocker.

Evidence: the amounts table, the fake-sheet row JSON, the outbox subject line.
