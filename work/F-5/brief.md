# Task brief: F-5, pricing engine and shared fixture

- Requirement IDs: CHK-1, CHK-2, CHK-3, CHK-4, CHK-10, CHK-12, CHK-13 (calculation only, no UI)
- Role: tk-data on Opus   Release: launch   Risk: high (money)   Size: M
- Branch: `task/F-5-pricing-engine` · PR base: `release/launch`
- Depends on: F-1 types (merged). Blocks: F-6, L3-1, L3-2, PB-1.
- Read only: `docs/v2/architecture/lld/LLD-04-CHECKOUT.md` §3, `LLD-07-BUILD-PUBLISH.md` §4.

## Why

CX-5: the customer pays the exact UPI amount once, so the site and Apps Script must reach the same
total from the same inputs. The fixture is the contract: Apps Script runs the same cases in F-6.

## Decisions (quoted)

> D-49: Q-18: discounts never stack (revisit only if a real case appears)

> D-64: K-2 keep whichever offer saves more; K-3 order offers apply only to full-price items; K-4 gift wrap once per order; K-5 free delivery judged after the offer

> D-06: Standard shipping ₹89 (incl. packaging); free above ~₹500–700

> D-07: Over size class/cart limit → bulk/corporate quote (MOQ, private rates), quote valid 10 days

> D-10: Gift message ≤ 500 chars; wrap fee ~₹30

DEFAULTS rows 8 to 13: ₹89, free from ₹599, wrap ₹30, automatic offer 20% from ₹500, no codes, pitch at 10 pieces, quote above 25 or for a large item.

## Rules the engine follows

1. Whole rupees only. Unit price is the listed price less the product's own discount, rounded up.
2. Items subtotal = sum of unit price × quantity.
3. Candidates: no offer, the automatic tier with the highest `minGoods` reached, and an entered code. Exactly one is used: the one with the lowest total to pay. On a tie: no offer, then automatic, then code. So an offer can never make the customer pay more, for example by dropping the order below the free-delivery line.
4. `minGoods` is measured on the items subtotal. The percentage applies only to full-price lines (lines with no product discount). Rounded so the customer pays the rounded-up amount.
5. Delivery is free when goods after the offer reach `freeAbove`, or the chosen code gives free delivery. `freeAbove: 0` means never free automatically.
6. Gift wrap is added once per order. It does not count towards free delivery.
7. Quote only: total pieces above `quoteAboveQty`, or any line with shipping class `large`. Then no delivery, no payable total and no UPI step.
8. A code result always says why: applied, unknown, expired, not started, minimum not reached, only full-price pieces, or the current offer is better.

## Threats to close (from SECURITY.md)

- T2 price, coupon and quantity tampering: the engine takes slugs, quantities and the price list, never a price from the cart. Quantities that are not whole numbers from 1 to 1000 are refused, not rounded.
- T3 payee swap: UPI details are not in the settings file.

## Acceptance criteria

- [ ] One pure function gives every number the summary needs, with no import of site config.
- [ ] `tests/fixtures/pricing-cases.json` is plain JSON (inputs, price list, settings, expected totals) that a different implementation can run. At least 40 cases: each rule above, each threshold at one below, equal and one above, dates at the edge of a code's validity, and large quantities.
- [ ] A property test over many random carts: total is a whole number ≥ 0, never higher than without an offer, never lower than the chosen offer allows, and two offers never combine.
- [ ] The current cart, `site.mjs`, `coupon.ts` and `/pricing.json` keep working unchanged. L3-1 switches the cart over.

## Not to touch

`src/config/site.mjs`, `src/lib/coupon.ts`, `src/lib/types.ts` (CTR-1), `src/pages/`, `src/scripts/`, `apps-script/`, `package.json`, `src/data/products.json`.
