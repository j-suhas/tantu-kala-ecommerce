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

- `ProblemReason`: `unknown`, `hidden`, `sold-out`, `unpriced`, `bad-quantity`, `empty-cart`, `bad-time`, `bad-settings` (the last three have `slug: ''`, and so does a line that is not an object)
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
11. Read a product status without outer spaces, in small letters, with hyphens as underscores (as `src/data/products.ts` does). Then:

| Status after that | Result |
| --- | --- |
| `available`, `made_to_order`, or none (missing, null, empty) | can be sold |
| `hidden` | `hidden` |
| `sold_out` and anything else | `sold-out` |

12. The time is milliseconds, a Date, or text such as `2026-12-23T12:00:00+05:30`. Text needs a time zone: `Z` or `+05:30`. Anything else is `bad-time`.
13. Every setting is checked on every order, also when the order doesn't use it. Text such as `"89"` is not a number. One bad value gives `bad-settings`:

| Setting | Allowed |
| --- | --- |
| `shipping.standard`, `shipping.freeAbove`, `giftWrap.fee` | whole number, 0 or more; must be there |
| `cart.bulkPitchQty`, `cart.quoteAboveQty` | whole number, 1 or more; must be there |
| `offers.auto`, `offers.codes` | a list, which can be empty; must be there |
| `auto[].minGoods` | whole number, 0 or more; must be there |
| `auto[].percentOff` | whole number, 1 to 99; must be there |
| `codes[].code` | text that is not empty, in capitals, no outer spaces |
| `codes[].percentOff` | empty, or a whole number from 1 to 99 |
| `codes[].freeDelivery` | empty, `true` or `false` |
| one benefit per code | `percentOff` or `freeDelivery: true`; both or neither is bad |
| `codes[].minGoods` | empty, or a whole number, 0 or more |
| `codes[].validFrom`, `codes[].validUntil` | empty, or a day that exists, written YYYY-MM-DD |

"Empty" means missing or null. The engine does not check `label`, `giftMessage.maxLength`, that `bulkPitchQty` is below `quoteAboveQty`, that `validFrom` is before `validUntil`, or repeated codes and tiers. Those are for PB-1.

## Watch out

- `apps-script/Code.gs` still has the old rounding in `unitPrice_` and `expectedTotal_`. No current price is affected. Until F-6, a new product whose price and percent fall in one of the 2,143 differing pairs (18% and 70% are examples) would show ₹1 less on the site than the script expects.
- When F-6 fixes `Code.gs`: change `it.fails` to `it` in `tests/unit/f5-breaker.test.ts`, and remove `todo` in `tests/uat/f5-breaker-server.test.mjs` and `test.fail` in `e2e/f5-data.spec.mjs`. Keep "changes no price in the current products.json" in `tests/unit/pricing.test.ts` when F-6 merges. Remove it only after the new production script is confirmed live: until then the live script still has the old rounding, and the parity test, which reads the script in the repo, can no longer see that.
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
| Data F4 old-rounding test | kept until the new production script is live | `pricing.test.ts` "changes no price…" |

## Fix round 2

- The parity test follows `SITE.shipping` and `SITE.coupons`. It stays green with delivery 89 and free from 599, with no offer, and with a changed price. It turns red when the script disagrees on price, delivery, offer or rounding.
- J1: a piece whose price or discount the engine refuses is sold out, on its page (`src/data/products.ts`) and on its card (`src/lib/catalog.ts`). Test: `products-status.test.ts`.
- Nine more fixture cases, and `pricing-contract-mutants.test.ts` now breaks the engine twelve ways.

The fixture is version 2 with 137 cases.

## Later

- Before L3-1, for the owner: the data tester found that all 25 pieces on sale have 10% off, so the 20% offer, which skips sale pieces, would reach none of them.

- L3-2: decide the wording or the number for "Add ₹X more", because of the last point above.
- L3-1/F-6: pass `shippingClass` and the settings through. Codes in a public file can be read by anyone.
- PB-1: refuse everything in the table above before publishing, plus the points the engine leaves out. LLD-07 allows an automatic offer of at most 50%; the engine allows 99%.
- J2: a discount typed as `20%` without quotes gives a program error in the content check, not our message.
- J3: the content check prints the reason far above its last line.

## Lesson for the lead

- Concept: a contract fixture. Expected totals are worked out from the rules, so two separate programs can be checked against the same answers.
- What to check: ask whether the expected numbers came from the rules or from the program's output. If from the output, the test only proves that the program agrees with itself.
- Mistakes made: my first 85 cases came from the rules, but I broke the engine in only one way to test them. The testers' wrong versions got past them. The engine also trusted the types of prices and settings. The first command tried to create a file through the shell and the guardrail blocked it; the file was then written with the Write tool, as the message says. The random-cart test first reached the "offer declined" branch only 28 times in 20,000 carts, so it now runs 60,000.
