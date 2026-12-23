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

## Fix round 1 (lead rulings, 23 Dec)

12. Lead: no product discount means undefined, null or 0. Anything else must be a whole number from 1 to 99, or the line is refused as `unpriced`. This replaces ruling 9 where it read a negative discount as none.
13. Lead: every setting the total uses is checked first. One bad value refuses the order with `bad-settings`. Delivery, wrap and minimums are whole numbers of 0 or more, quantity limits 1 or more, percentages 1 to 99, and a code has exactly one benefit.
14. Lead: an invalid time, missing lines, an empty line, missing products or missing offers give a problem and never throw. A bad time is refused even with no code.
15. Lead: there is one fixture, and it must fail for every wrong version the testers wrote.
16. Lead: the content check covers price and `discountPercent`, and its messages say what to write.
17. Lead: the settings test checks shape and allowed values, not the values themselves.
18. Lead: the Code.gs rounding (F5-B3) belongs to F-6. Its tests are marked as expected to fail; the check over today's catalogue stays live.

Rulings made while fixing:

19. Ruling, corrected in round 2: when a price would be refused, `priceInfo` gives `final: 0` with no discount. My first version said nothing wrong is shown. That was untrue: the journey tester (J1) could add such a piece, the bag said "₹0 each" and the pay screen opened at ₹0. The content check stops the build first, but the page must not depend on that. See ruling 24.
20. Ruling: a bad time has its own reason, `bad-time`, and text must carry a time zone. Why: text without one means a different moment on each computer. Cost if wrong: callers must send ISO text, milliseconds or a Date.
21. Ruling: missing lines count as `empty-cart`; an empty line or a missing product list gives `unknown`. Why: these reasons already say it. Cost if wrong: wording only.
22. Ruling: `bad-settings` also covers code dates that are not real YYYY-MM-DD days and codes not stored in capitals. Why: a badly written end date keeps an expired code working, and a code in small letters can never match; ruling 13 says nothing bad is skipped silently. Cost if wrong: such a typo stops orders until it is corrected.
23. Ruling: the two content checks are in `validateProducts` in `src/lib/content.ts`, which `scripts/validate-content.mjs` runs. Why: the price check already lives there and has unit tests; the script itself needed no change. Cost if wrong: move about eight lines.

## Fix round 2 (lead rulings, 23 Dec)

24. Lead: a visible product whose price or discount the engine refuses is sold out, as a price of 0 already was. `src/data/products.ts` asks `payablePrice`, so the rule is written once.
25. Lead: a product status is compared as `src/data/products.ts` does it, and a line that is not an object gives `slug: ''`.
26. Lead: the "changes no price" test stays until the new production script is confirmed live.
27. Ruling: `src/lib/catalog.ts` follows ruling 24 too. Why: it dropped a bad discount and showed the full price on a card while the product page would say sold out. Cost if wrong: four lines to put back.
28. Ruling: a refused product gets price 0 in `/pricing.json`, as one without a price does. Why: nothing downstream can then use the refused price. Cost if wrong: the feed hides the typed price; the content check shows it.
