# Defaults used in the launch sprint

Suhas's review list before launch (D-135). Each row is a choice made without asking. Rows are
grouped into must-answer, fine as is and cosmetic at the release PR.

## In three groups

The numbers are the rows below.

**You must answer before the launch**

| Row | Question |
| --- | --- |
| 14, 22 | Which UPI ID and payee name does a customer see: embox, or a person? |
| 15, 28 | Seller name, address, person for complaints, where you do not ship, when an order can still be cancelled |
| 36 | How long do making and delivery take? |
| 17 | Every piece is on a 10% sale, so nobody can get the 20% offer. Drop the sale or the offer? |
| 8, 9 | Is ₹89 for delivery right, and free from ₹599? |
| 16 | How long do you keep customer data? Ask a professional |

**Fine as it is; change it when you like:** 6, 10 to 13, 18 to 21, 24 to 27, 29, 32 to 35, 37.

**Cosmetic, or settled:** 1 to 5, 7, 23, 30, 31.

## All rows

| # | Area | Default chosen | Why (source) | Where used (file/setting) | To change |
| --- | --- | --- | --- | --- | --- |
| 1 | Promo bar | Kept | D-139 | site layout, `src/config/site.mjs` | edit the config value |
| 2 | Card discount | One discount signal per card | D-139 | `ProductCard.astro` | tell the lead |
| 3 | Struck ₹79 shipping | Dropped | D-139 (it was never charged) | `site.mjs` `shipping.strikethroughFrom` | not recommended |
| 4 | Checkout | In this release | D-139 | R3 tasks | none |
| 5 | Home tiles | Follow the mockup; Gifts & combos hidden until combo data exists | D-139, D-141 | `CollectionTiles.astro` | add a combo to the product data |
| 6 | Apps Script source | Plain `.gs`, no TypeScript build | LAUNCH-SPRINT wave 0 (D-29 step skipped) | `apps-script/` | none |
| 7 | Collections | None yet. Each type (Rakhis and so on) already has its own page and home tile, and a collection of one type would be a copy of it | D-54, D-141; changes the wave 0 seed | L1-4 config | name a collection and its tags in the collections config |
| 8 | Shipping fee | ₹89 per order | D-06 | settings `shipping.standard` | one number |
| 9 | Free delivery from | ₹599, measured after the offer | IN-06 proposal inside the D-06 range; K-5 | settings `shipping.freeAbove` | one number |
| 10 | Gift wrap | ₹30 once per order | D-10, K-4 | settings `giftWrap.fee` | one number |
| 11 | Automatic offer | 20% off from ₹500, as on the site today; full-price pieces only, never added to a sale price or a code | IN-09 proposal, D-49, K-2, K-3 | settings `offers.auto` | edit or empty the list |
| 12 | Codes | None at launch | IN-09 proposal | settings `offers.codes` | add a code |
| 13 | Bulk limits | Suggest bulk rates at 10 pieces; quote request above 25 or for any large item | IN-08 proposal | settings `cart.*` | two numbers |
| 14 | UPI ID and payee | The ID already on the live site stays; marked [OWNER] until Suhas gives the embox merchant ID | IN-11, CX-10; never invented | `site.mjs` `upi` | **Suhas must confirm before launch** |
| 15 | Legal seller, address, grievance contact | Visible [OWNER] markers | IN-05, D-135 | contact and policy pages | **Suhas must supply before launch** |
| 16 | Data retention | Nothing is deleted automatically; the owner can erase one customer's data on request | IN-17, LLD-06 B-7 | Sheet menu, privacy page | **needs a professional's answer** |
| 17 | Promo bar and sale prices | The bar shows only when at least one piece can get the offer. Today every priced piece is on a 10% sale, and offers never add to a sale price, so the bar would be hidden. Today's site adds both offers and charges no delivery: four Terracotta bracelets cost ₹404 now and would cost ₹593 in the new checkout (₹504 + ₹89) | D-49, D-64 K-3, D-139; a bar nobody can use would mislead | L2-1 | **Suhas decides before launch:** drop the 10% sale, or drop the 20% offer |
| 18 | Threat model numbers | Starting limits marked "(suggested)" in THREATS.md, such as 30 unmarked orders an hour and 300 a day | R-14, R-15, R-19, R-20, R-21, R-38 | Apps Script settings, F-6 onward | one number each |
| 19 | What counts as a piece | A set of 3 counts as one piece towards the bulk limits | F-5 ruling 3 (CHK-12 says cart quantity) | `src/lib/pricing.ts` | one line |
| 20 | Free-delivery codes | They also work when every piece is on sale | F-5 ruling 4; it favours the customer | `src/lib/pricing.ts` | one line |
| 21 | After a festival cutoff | Ordering stays open, with the line "they may reach you after the festival" | DES-R3 mockup, approved by the lead | festival page, checkout | tell the lead |
| 22 | Embox payment sentence | "Payments are received by embox on behalf of Tantu Kala" shows only when the payee name and UPI ID are confirmed in config (row 14) | CX-10; it may be untrue for the UPI ID now on the site | checkout, order placed | fill in row 14 |
| 23 | All 11 new mockups (checkout, orders, requests, status, pay link, policies, reviews, combos, festival) | Approved by the lead for the build | Sprint rule 9 | `docs/design/mockups/` | tell the lead |
| 24 | Limits on forms | 1,000 characters for a request, 500 for a review, 5 request photos, 3 review photos | DES-R3; nothing decided | Apps Script and forms | one number each |
| 25 | Combo with a sold-out piece | The whole combo shows as sold out | DES-R3; we cannot send an incomplete combo | product page, order script | tell the lead |
| 26 | Full festival | A full festival warns the customer and still takes the order | DES-R3; same rule as row 21 | festival page | tell the lead |
| 27 | Review without a name | Shown as "Tantu Kala customer"; nothing is published without the customer's consent and your approval | DES-R3, PST-2 | product page | one line |
| 28 | Policy facts | Visible [OWNER] markers: where you do not ship, cancelling before making starts, complaint times, seller details. All in `src/config/legal.mjs` | PG-2, PG-4; never invented | policy pages, contact | **Suhas must supply before launch** |
| 29 | Quotes for custom orders | Hold for 10 days, the same as bulk quotes | D-07 says it for bulk; LLD-06 uses it for every request | custom order page, terms, Sheet | one number |
| 30 | Reviews of orders with several products | You choose which product the review is for when you approve it | DES-R3 | Reviews tab | tell the lead |
| 31 | Tracking word for video links | `utm_medium=video`, next to the ones in METRICS section 4 | METRICS has no word for videos | video links, Sheet source column | tell the lead |
| 32 | Pieces made for another festival | Still orderable, with a small "Made for Raksha Bandhan" note | D-120; informs, never blocks | cards, product page | tell the lead |
| 33 | Stock numbers | Shown and limited in the bag, not checked again by the order script. Every product has none today | CX-3: pieces are made to order; CTR-1 ruling 9 | order script | tell the lead before you start filling in stock |
| 34 | Damaged or wrong parcels | The promise already on the live site stays: tell us within 48 hours with a photo, replacement or full refund, refunds in 5 to 7 working days | It is published today; taking it away without you would be worse | shipping page | tell the lead |
| 35 | Google's AI training switch | **Changed by Suhas on 31 Dec (D-145): allowed.** Before: blocked, together with the other AI training crawlers | D-57. Google has one switch for training and for the Gemini app, so Google stops using our pages to back up Gemini app answers. Google Search is not affected, says Google. Smaller trade-offs of the same kind: Meta's, Amazon's and Common Crawl's crawlers also feed their own assistants or other people's tools | `robots.txt`; Cloudflare must match | add `Google-Extended` to the list again |
| 36 | Making and delivery times | No number of days on the new shipping page: a marker shows until you give one | D-114: no day count before you confirm one | `deliveryTimes` in `src/config/legal.mjs` | write one sentence there |
| 37 | Couriers whose tracking pages may be linked | India Post (default, no direct link yet), DTDC, Delhivery, Blue Dart | OPS-8 names India Post; the others are common couriers in India. The list keeps a wrong link in the Sheet away from customers | `COURIER_HOSTS_` in `apps-script/Shipped.gs` | tell the lead which courier you use |
