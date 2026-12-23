# Rulings: F-5

1. Ruling: the fixture holds one shared product list and five named settings; each case names its settings. Why: 85 copies of the same list would hide the numbers that matter. Cost if wrong: a small script can expand it.
2. Ruling: an empty cart is refused with `{ slug: '', reason: 'empty-cart' }`. Why: otherwise it would be a payable ₹89 of delivery. Cost if wrong: the cart page must treat this reason as its empty state.
3. Ruling: "pieces" in the cart limits means the sum of quantities, so a set of 3 counts as one. Why: CHK-12 says "cart quantity". Cost if wrong: large sets reach the quote limit later than the owner wants; one line to change.
4. Ruling: a free-delivery code also works when every piece is on sale. Why: the full-price rule covers the percentage; delivery is not a second discount on a piece. This favours the customer. Cost if wrong: ₹89 per such order.
5. Ruling: `not-better` covers both "the current offer is better" and "the code changes nothing", for example when delivery is already free. Why: the customer pays the same either way. Cost if wrong: wording only.
6. Ruling: for a quote, `total` is `null`, not 0, and `delivery` is 0. Items, offer and wrap fee are still given as an estimate. Why: `null` can't be mistaken for an amount to pay. Cost if wrong: the summary has to hide the offer on quotes.
7. Ruling: a large item is the quote reason when both reasons hold. Why: removing pieces would not help that customer. Cost if wrong: wording only.
8. Ruling: `freeDelivery.missing` is `null` when delivery is never free or the cart is a quote. Why: there is no honest amount to show. Cost if wrong: one check in the UI.
9. Ruling: a product is refused as `unpriced` when its price is not a whole number above 0, or its discount leaves nothing to pay. An unknown status counts as sold out, a missing one as available, as `src/data/products.ts` does. Why: refuse rather than guess a price. Cost if wrong: a mistyped product can't be ordered until it is corrected.
10. Ruling: codes ignore case and outer spaces, and only a real `true` adds gift wrap. Why: never charge ₹30 for the text "false". Cost if wrong: none seen.
11. Ruling: `priceInfo` now uses the whole-number form, as the plan says when the two forms differ. Why: the old form charged ₹1 too much for 2,143 of 450,000 price and percent pairs. No current product price changes. Cost if wrong: see the Apps Script note in the handoff.
