# Handoff: F-5, pricing engine and shared fixture

Branch `task/F-5-pricing-engine`. No page uses `computeTotals` yet; L3-1 switches the cart over.

## Signature

```ts
computeTotals(input: {
  lines: { slug: string; qty: number }[];
  products: { slug; price; discountPercent?; status?; shippingClass? }[];
  settings: PricingSettings;          // SETTINGS in src/config/settings.mjs
  code?: string | null;
  giftWrap?: boolean;
  now: string | number | Date;        // text needs a time zone
}): Totals | { ok: false; problems: { slug: string; reason: ProblemReason }[] }
```

`Totals`: `ok: true, lines [{ slug, qty, unitPrice, fullPrice, lineTotal }], itemsSubtotal,
offer { source: 'auto'|'code', label, percentOff, freeDelivery } | null, discount, goods, delivery,
wrapFee, total (number | null), freeDelivery { reached, missing (number | null) }, bulkPitch,
quoteOnly, quoteReason ('large-item'|'quantity'|null), codeResult { code, status } | null`

- `ProblemReason`: `unknown`, `hidden`, `sold-out`, `unpriced`, `bad-quantity`, `empty-cart`, `bad-time`, `bad-settings` (the last three have `slug: ''`)
- `CodeStatus`: `applied`, `unknown`, `not-started`, `expired`, `below-minimum`, `no-full-price`, `not-better`
- `priceInfo` and `payablePrice` keep their signatures. They give ₹0 for a price the engine would refuse; the cards leave that blank.

## Rules for F-6 (Apps Script)

1. Run `tests/fixtures/pricing-cases.json`: for each case, use the top-level `products` and `settings[case.settings]`, and compare the whole `expected` object.
2. Percentage: `Math.ceil(amount * (100 - percent) / 100)`. Multiply first. Don't use `1 - percent / 100`.
3. Unit price is rounded per piece. An offer is rounded once, on the sum of the full-price lines.
4. A line gets the first problem in this order: unknown, hidden, sold out, unpriced, bad quantity. All problem lines are returned, in cart order.
5. Code checks run in this order: unknown, not started, expired, below minimum, no full-price pieces, not better.
6. The day is the India date: add 5.5 hours to the UTC time and take the date part. Compare as text.
7. Candidates in the order no offer, automatic, code. A later one must be strictly cheaper to win.
8. Before anything else, check every setting, then the time. A bad one returns `bad-settings` or `bad-time` alone. Nothing is thrown.
9. A product discount is empty (undefined, null or 0) or a whole number from 1 to 99. Anything else is `unpriced`; never convert text to a number.
10. `total: null` means a quote: refuse payment with `QUOTE_REQUIRED`.

## Watch out

- `apps-script/Code.gs` still has the old rounding in `unitPrice_` and `expectedTotal_`. No current price is affected. Until F-6, a new product whose price and percent fall in one of the 2,143 differing pairs (18% and 70% are examples) would show ₹1 less on the site than the script expects.
- When F-6 fixes `Code.gs`: change `it.fails` to `it` in `tests/unit/f5-breaker.test.ts`, and remove `todo` in `tests/uat/f5-breaker-server.test.mjs` and `test.fail` in `e2e/f5-data.spec.mjs`. Then remove "changes no price in the current products.json" from `tests/unit/pricing.test.ts`, because it would reject valid new prices. Until then `tests/unit/f5-data-parity.test.ts` guards every product on sale.
- `bad-settings` stops every order. PB-1 must refuse such a value before it is published.
- `/pricing.json` and `src/data/products.ts` don't pass `shippingClass` on, and `/pricing.json` has no `settings`. Without them a large item would be priced as a normal order.
- `freeDelivery.missing` is the gap after the offer. With 20% off, adding exactly that value of pieces doesn't always reach free delivery: ₹500 of full-price goods shows ₹199 missing, and ₹699 of goods comes to ₹560 after the offer.

## Fix round 1

| Finding | Status | Test |
| --- | --- | --- |
| B1 discount as text | fixed | fixture "refused: a product discount…", `f5-breaker` F5-B1 |
| B2 bad settings | fixed | 20 fixture cases, `pricing.test.ts` "settings: …", `f5-breaker` F5-B2 |
| B3 Code.gs rounding | F-6 | expected to fail; parity over today's catalogue is live |
| B4, data F2 fixture gaps | fixed | `pricing-contract-mutants.test.ts` breaks the engine six ways |
| B5, B6 crashes | fixed | `pricing.test.ts` "bad input is refused and never throws" |
| B7, B8 content check | fixed | `content.test.ts` |
| Data F1 | F-6 (same cause as B3) | `e2e/f5-data.spec.mjs`, expected to fail |
| Data F3 settings test and comment | fixed | `pricing.test.ts` "settings file" |
| Data F4 old-rounding test | open, remove with F-6 | none |

The fixture is version 2 with 128 cases.

## Later

- Before L3-1, for the owner: the data tester found that all 25 pieces on sale have 10% off, so the 20% offer, which skips sale pieces, would reach none of them.

- L3-2: decide the wording or the number for "Add ₹X more", because of the last point above.
- L3-1/F-6: pass `shippingClass` and the settings through. Codes in a public file can be read by anyone.
- PB-1: the settings validator must check percentages (1 to 50), code format and dates; the engine trusts the settings.

## Lesson for the lead

- Concept: a contract fixture. Expected totals are worked out from the rules, so two separate programs can be checked against the same answers.
- What to check: ask whether the expected numbers came from the rules or from the program's output. If from the output, the test only proves that the program agrees with itself.
- Mistakes made: my first 85 cases came from the rules, but I broke the engine in only one way to test them. The testers' wrong versions got past them. The engine also trusted the types of prices and settings. The first command tried to create a file through the shell and the guardrail blocked it; the file was then written with the Write tool, as the message says. The random-cart test first reached the "offer declined" branch only 28 times in 20,000 carts, so it now runs 60,000.
