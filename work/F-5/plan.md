# Plan: F-5 — pricing engine and shared fixture
Brief: `work/F-5/brief.md`   Agent: tk-data   Model: Opus (money)

## Step 1 — settings with the default values
Files: `src/config/settings.mjs` (create)
Change: export `SETTINGS` with the keys of LLD-07 §4: `shipping { standard: 89, freeAbove: 599 }`, `giftWrap { fee: 30 }`, `giftMessage { maxLength: 500 }`, `cart { bulkPitchQty: 10, quoteAboveQty: 25 }`, `offers { auto: [{ minGoods: 500, percentOff: 20, label: '20% off orders of ₹500 or more' }], codes: [] }`. A comment on each value in plain words, for a non-technical reader. No UPI fields.
Verify: `node -e "import('./src/config/settings.mjs').then(m=>console.log(JSON.stringify(m.SETTINGS)))"`

## Step 2 — the fixture first
Files: `tests/fixtures/pricing-cases.json` (create)
Change: `{ version, cases: [{ name, now, products, settings, input: { lines: [{ slug, qty }], code, giftWrap }, expected }] }`. Work out each expected value by hand from the rules in the brief, not from the code. Use invented slugs such as `test-a`.
Verify: `node -e "JSON.parse(require('fs').readFileSync('tests/fixtures/pricing-cases.json'))"`; count ≥ 40.

## Step 3 — the engine
Files: `src/lib/pricing.ts` (edit: add, keep `priceInfo` and `payablePrice` exports), `tests/unit/pricing.test.ts` (create)
Change: `computeTotals({ lines, products, settings, code, giftWrap, now })` returns `{ ok: true, lines, itemsSubtotal, offer, discount, goods, delivery, wrapFee, total, freeDelivery: { reached, missing }, bulkPitch, quoteOnly, quoteReason, codeResult }` or `{ ok: false, problems: [{ slug, reason }] }` for an unknown, hidden, sold-out or unpriced product and for a bad quantity. `now` is an argument. Dates in a code are whole days in India time; `validUntil` includes that day.
Percentages use whole-number arithmetic: `Math.ceil(amount * (100 - percent) / 100)`. Compare this with today's `Math.ceil(price * (1 - d / 100))` for every price from 1 to 5000 and percent from 1 to 90 and report the differences. If they differ, use the whole-number form in `priceInfo` too and show that no price in the current `products.json` changes.
Code only in plain JavaScript that Apps Script could mirror line by line: no library, no clever types.
Verify: `npx vitest run tests/unit/pricing.test.ts` → all pass.

## Step 4 — random carts
Files: `tests/unit/pricing-properties.test.ts` (create)
Change: at least 5,000 carts from a fixed seed, checking the properties in the brief.
Verify: `npx vitest run tests/unit/pricing-properties.test.ts`

## Step 5 — whole suite
Verify: `npm test`, `npm run build`, `npm run check:content`, `npm run check:pii`. `git diff --stat release/launch` lists only the files above and `work/F-5/`.

## Done when
- Every step verified, the brief's acceptance criteria met, committed on the task branch, `work/F-5/handoff.md` written with the exact function signature and rules for F-6. Do not push and do not open the PR.

Approved: lead, 23 Dec 2026
