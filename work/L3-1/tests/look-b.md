# Look test: L3-1 part B, bag and checkout (design and text)

Branch `test/L3-1-b-look` on `task/L3-1-b-pages` at 159833f. Mockup: `docs/design/mockups/cart-checkout.html`.
Slot 27, one worker, Chromium with Pixel 7 settings. About 60 states at 360 and 1280 px, the main ones at
320 px with text twice as large. Scripts: `look-b/capture.spec.mjs`, `look-b/extra.spec.mjs`; proof pictures in
`look-b/proof/` (all other pictures stay in `test-results/`, not committed). Most pictures were taken at 9f3f909;
dd518be changed one notice, and the "another tab" states were taken again after it.

## Findings

| # | Level | State, width | Seen | Mockup or source | Smallest repair |
| --- | --- | --- | --- | --- | --- |
| 1 | Minor | Every "Your order is not confirmed" screen, 360, 1280, 320x2 | The notice box touches the heading: 0 px between them (measured at 360 and 1280). `proof/failure-busy-360.png` | 12 px between blocks (`.state>*+*`) | `checkout.css`: `:global(.co-page h1 + .co-narrow) { margin-top: var(--s3); }` |
| 2 | Minor | Too many orders just now (`RATE_LIMITED`), all widths | "Try again" is the solid button and first; WhatsApp is the outline one. The notice says "Send the order on WhatsApp, or try again later." `proof/failure-busy-360.png` | State 6: WhatsApp solid and first, "Try again" second. Not in `rulings.md`; `gates.md` has no row for state 6 | For this answer only, WhatsApp solid and first. Keep "Try again" first for "no confirmation" |
| 3 | Minor | `/contact/` built with the switch on `'whatsapp'` | "Ordering? Add pieces to your cart and check out. You do not need to message us first." The bag page says ordering is paused and to send it on WhatsApp (read in `uat/l3-1-whatsapp/contact/index.html`) | VOICE: plain and true. `handoff-b.md` says shipping and privacy follow the switch; contact does not | Make this line follow the switch. By the code, `privacy.astro` also speaks of an "order form" in this mode, which has none |
| 4 | Nit | Sold-out piece, all widths | The price place says "Not available". `proof/sold-out-360.png` | State 7: "Sold out" | `Bag.tsx`: "Sold out" for a sold-out piece |
| 5 | Nit | Expired and Cancelled, all widths | The first sentence under the heading repeats the heading. `proof/expired-360.png` | LLD-04 §4a gives the sentence, without a heading | Leave the first sentence out of the body |
| 6 | Nit | Notices, all widths | Some titles end with a full stop ("Another tab placed an order.", "Your total is now ₹649.", "We can't take this order on the site just now."), others not ("Prices were updated", "A piece sold out") | Mockup titles have none | Drop the stops in titles |
| 7 | Nit | Errors, prices updated, total changed, 360 | The notice stands above "Your total". After new prices at 360x800 the button is cut by the bottom edge | State 13 draws the summary at the top of the form, state 15 the notice right above the button. No ruling | Write a ruling; the place near the button works |
| 8 | Nit | Product page, header, contact, privacy against the bag | "Add to cart", "added to cart", "your cart" on the site; "Your bag" here. Both words are in approved mockups | VOICE: one shop | Later item: lead picks one word |
| 9 | Nit | 1280 | Header inset is about 12 px here and about 32 px on `/shop/`, so the logo moves when she opens the bag | Matches this mockup, not the rest of the site | Later item |
| 10 | Nit | 320 px, text 200% | "confirmed" breaks inside the word (waived in `gates.md`); the order number takes three lines | Floor: still readable, nothing cut off | Smaller `.co-ref` under 340 px, if wanted |

## Parity

| State | Mockup | Page | Verdict |
| --- | --- | --- | --- |
| 1 Filled bag, offer, gift, details, total | Phone order; total right and not sticky on desktop | Same; "order number" for "order reference", no "then pay by UPI" (L3-3) | Matches |
| 2 Loading | Notice, disabled button | Same, plus the WhatsApp link (ruling 48) | Matches |
| 3 Script off | Heading, text, WhatsApp | Same | Matches |
| 4 Empty | Text, two buttons | Same | Matches |
| 5 Paused (WhatsApp only) | Notice, bag, WhatsApp button | Same, with offer and total | Matches |
| 6 Too many orders | WhatsApp first | Try again first | Finding 2 |
| 7 Sold out | "Sold out" | "Not available" | Finding 4 |
| 8 Offer code results | Line under the field | Same wording; "couldn't check" not reached | Matches |
| 9 Free delivery | Text and bar | Same | Matches |
| 10 Bulk | Notice and button | WhatsApp (ruling 39) | Matches |
| 11 Gift limit | Count and line | Same | Matches |
| 12 Festival | Notice and link | No order date (ruling 50) | Matches |
| 13 Form errors | Summary with links, marked fields | Same; summary above the total | Finding 7 |
| 14 Pincode lookup failed | Hint, type city and state | Same | Matches |
| 15 Prices updated | Notice above button | Notice above total | Finding 7 |
| 16 Quote | Form | WhatsApp (ruling 39) | Matches |
| Placing, Try again, failures, placed, paid, claimed, expired, cancelled, closed, other tab | Not drawn | Same header, fields and colours as the rest | Findings 1, 5 |

## Checked and clean

- Computed on the captured states: no text under its contrast limit, no button, link or field under 44 px
  (checkbox 44 px by its style), nothing wider than the screen.
- Focus ring: 22 Tab stops from the top to "Place order" all have the 3 px umber ring.
- Fonts, colours, fields and button shapes read as the same shop as `/`, `/shop/` and `/contact/`.
- Rupee amounts are written one way everywhere (₹1,800, −₹1,800). No typing mistake seen. No invented fact;
  the payee is a visible `[OWNER: …]` marker.

## Not covered

Real phones, Safari, the browsers inside WhatsApp and Instagram, hover, the "added to cart" toast, product
pictures and product text, share previews, behaviour (the builder's suites), wildcard rounds (not asked).

Result: 0 Blocker, 0 Major, 3 Minor, 7 Nit
