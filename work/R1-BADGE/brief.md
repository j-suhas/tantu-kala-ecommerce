# R1-BADGE: cart badge never shows a negative or fractional count (ticket #68)

Release R1 · Role tk-data · Effort medium · Size XS · Risk low (display only, no money change)

Problem: a damaged or hand-edited stored cart can make the header cart badge show a negative or fractional count. The cart page already cleans quantities.
Where: `src/lib/cart.ts` (the badge count), its unit test, and wherever the header reads it. No change to pricing, totals, order recording, Apps Script or the Sheet.

Done means (from the ticket):
- Stored quantities -2, 0, 2.7, "3", NaN, null and a huge number give a whole, non-negative badge. A line with an unusable quantity counts as 0 or is dropped, using the same rule the cart page uses.
- A normal cart shows the same count as before (1, then 3, then 5 in the money-path test).
- New unit tests fail on the old code and pass now.
- `npm test`, `npm run test:uat`, build and `npm run check:*` pass; cart totals stay 162, 562 and 879 on the three reference carts.
- Commit type `fix(cart): ...`.
