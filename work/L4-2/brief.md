# Task brief: L4-2, bulk and corporate request

- Requirements: REQ-3, REQ-4, CHK-10, CHK-12; D-07 (quote valid 10 days)   Release: launch   Risk: high (customer data, uploads)
- Mockup (approved): `docs/design/mockups/bulk-order.html`, seven states and the build notes
- Branch: `task/L4-2-a-page` · tk-frontend, Opus · starts when L4-1 part A is on `release/launch` (merge the release first)

## What to build

1. The bulk form as a variant of the request form of L4-1, not a copy: company, pieces in all, budget, needed by, notes, logo or photos, contact, delivery address. Limits from `request.create` in the contract.
2. Opened from the bag it is filled with the lines of the bag, personalisation included. Changes there leave the bag alone. "Pieces in all" follows the lines until the customer types in it. No prices.
3. The ways in: the bulk card and the over-limit notice of the checkout (`task/L3-1-b-pages`). What the checkout needs goes in the handoff as a patch, for L3-4.
4. Behind the same switch as L4-1.

The script half is the same `request.create`: L4-1 part B builds it for both types.

## Threats, each with a test

R-14, R-25, R-28, R-37, R-38 (browser half). Nothing about the bag in the address.

## Acceptance

- [ ] All seven states, 320 to 1280 px, text twice as large, targets 44 px, focus, spoken status.
- [ ] An empty bag, a piece that is gone, 50 lines, and a bag changed in another tab.
- [ ] The tests of the custom order form still pass unchanged.
- [ ] With the switch off `dist/` is the same as before. `design-gates` and parity table.

## Not to touch

`apps-script/`, `src/components/checkout/`, `src/lib/`, `src/config/site.mjs`, `SiteHeader`, `public/_headers`. No new npm package.
