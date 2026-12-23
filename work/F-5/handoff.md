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

- `ProblemReason`: `unknown`, `hidden`, `sold-out`, `unpriced`, `bad-quantity`, `empty-cart`
- `CodeStatus`: `applied`, `unknown`, `not-started`, `expired`, `below-minimum`, `no-full-price`, `not-better`
- `priceInfo` and `payablePrice` keep their signatures.

## Rules for F-6 (Apps Script)

1. Run `tests/fixtures/pricing-cases.json`: for each case, use the top-level `products` and `settings[case.settings]`, and compare the whole `expected` object.
2. Percentage: `Math.ceil(amount * (100 - percent) / 100)`. Multiply first. Don't use `1 - percent / 100`.
3. Unit price is rounded per piece. An offer is rounded once, on the sum of the full-price lines.
4. A line gets the first problem in this order: unknown, hidden, sold out, unpriced, bad quantity. All problem lines are returned, in cart order.
5. Code checks run in this order: unknown, not started, expired, below minimum, no full-price pieces, not better.
6. The day is the India date: add 5.5 hours to the UTC time and take the date part. Compare as text.
7. Candidates in the order no offer, automatic, code. A later one must be strictly cheaper to win.
8. `total: null` means a quote: refuse payment with `QUOTE_REQUIRED`.

## Watch out

- `apps-script/Code.gs` still has the old rounding in `unitPrice_` and `expectedTotal_`. No current price is affected. Until F-6, a new product whose price and percent fall in one of the 2,143 differing pairs (18% and 70% are examples) would show ₹1 less on the site than the script expects.
- `/pricing.json` and `src/data/products.ts` don't pass `shippingClass` on, and `/pricing.json` has no `settings`. Without them a large item would be priced as a normal order.
- `freeDelivery.missing` is the gap after the offer. With 20% off, adding exactly that value of pieces doesn't always reach free delivery: ₹500 of full-price goods shows ₹199 missing, and ₹699 of goods comes to ₹560 after the offer.

## Later

- L3-2: decide the wording or the number for "Add ₹X more", because of the last point above.
- L3-1/F-6: pass `shippingClass` and the settings through. Codes in a public file can be read by anyone.
- PB-1: the settings validator must check percentages (1 to 50), code format and dates; the engine trusts the settings.

## Lesson for the lead

- Concept: a contract fixture. Expected totals are worked out from the rules, so two separate programs can be checked against the same answers.
- What to check: ask whether the expected numbers came from the rules or from the program's output. If from the output, the test only proves that the program agrees with itself.
- Mistakes made: the first command tried to create a file through the shell and the guardrail blocked it; the file was then written with the Write tool, as the message says. The random-cart test first reached the "offer declined" branch only 28 times in 20,000 carts, so it now runs 60,000.
