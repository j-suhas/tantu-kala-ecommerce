# R1-PARITY: fix the PR #79 design review, then an AI-tells pass

Source: Cowork review of #79 (22 Dec), passed on by Suhas on 22 Dec with "finish the R1 work". Requirements: D-114, D-91, CAT-1, CAT-3, CAT-6, hard rules 3, 4, 5.
Branch: `release/r1` (lead, one commit per item). Size: M.

Not touched until Suhas answers Q1 to Q3: promo bar, discount pills, struck prices, the Rs 79 strike, the Gifts & combos tile. Not touched, D-133: product names, descriptions, photos.

Acceptance:
1. Breadcrumb text starts at the same x as the page heading at 390 and 1280 px, on every page that has one.
2. Product pages and every card say "Made to order" (or "Sold out"), never "Available". No day count on product pages. Size, Delivery and Shipping rows are there.
3. A product with several photos shows thumbnails and "Photo 1 of N"; a product with one photo shows neither (CAT-3).
4. Logo is 26 px Fraunces.
5. Nothing on the cart page floats over headings or fields. No emoji.
6. One card markup on home, shop and related. No Add button on cards (as in the mockups).
7. Footer has Shop, Tantu Kala, Say hello; links only to pages that exist.
8. Contact custom box has a "Start a custom order" button.
9. `&& node` spacing.
10. AI-tells pass: findings listed, fixed where not owner-held.
11. Mockup-parity table in `work/release-r1/`.
All checks and browser suites pass again.
