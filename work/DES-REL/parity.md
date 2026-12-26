# DES-REL: design check of the release

Checked commit 99ea5ac (new checkout on). Served by `CI=1 TK_UAT_SLOT=19 npm run uat -- --ci --offline`
with the local fake order sheet. Playwright Chromium, not a real phone. Nothing was repaired.

**Verdict: the Floor gates pass on everything checked. No Major found.**

## Measured

- 13 page types at 320 and 412 px (100% text) and at 320 and 360 px (200% text): no sideways scroll,
  no text under 12 px, no link or button under 44 px (inline links and checkboxes left out of the count).
- Cart, order placed and pay at 360 and 1280 px: no sideways scroll.
- `ui-lint` on `/` and `/cart/` at 360 px: 0 errors, 0 warnings.
- Cart errors: focus moves to the "Check 4 details" box.
- With an Android browser identity the pay screen shows "Pay with a UPI app" as the main button.
- No internal link in the built pages points to a page that was not built.

## Parity

Severity is given only where something should change.

| Page | Mockup | Match | Differences |
| --- | --- | --- | --- |
| Home | `homepage.html` | small differences | 2 collection tiles for 3 (DEFAULTS 5) |
| Shop, type, occasion | `catalog-nav.html` | small differences | sale prices show with the old price; type and occasion pages read "Filter and sort (1)" for the page's own topic (Nit) |
| Gifts and combos | `catalog-nav.html` | yes | none |
| Festival (Diwali) | `festival-landing.html` | no festival running | empty page reads as a failed filter (Minor 2) |
| Collection | none | not built | DEFAULTS 7 |
| Product, on sale | `product-detail.html` | small differences | "10% off" pill; small-change link goes to WhatsApp; single photo, so no thumbnails |
| Product, sold out | `product-detail.html`, `states.html` | small differences | no disabled "Add to cart" above "Tell me when it is back" |
| Product with choices | `product-detail.html` | not checked | no product in the catalogue has choices |
| "Added to cart" message | `patterns.html` (not opened) | not compared | narrow three-line pill over the text (Minor 1) |
| Cart, empty and filled | `cart-checkout.html` | small differences | "cart" for "bag" (L3-3 ruling) |
| Cart errors | `cart-checkout.html` | not compared state by state | box, field marks and focus work |
| Order placed and pay | `order-placed.html` | small differences | as recorded in `work/L3-3/gates.md` |
| "I've paid" | `order-placed.html` state 5 | small differences | no status link (L3-3 ruling 19) |
| Contact | `contact.html` | small differences | seller details box added |
| Our story (extra) | `about.html` | small differences | only the craft with a photo shows |
| Shipping, privacy, terms | `policies.html` | yes | pills wrap to two rows at 360 px, as the mockup does; Terms and Privacy compared by pattern only |
| 404 | `404.html` | yes | none |

## Problems

**Minor 1. "Added to cart" message.** Product page, 360 px. It is about half the screen wide, so a
long name makes a three-line oval that covers the description for 1.6 s. Cause: `left-1/2` limits the
shrink-to-fit width. Repair in `src/layouts/BaseLayout.astro` (`#toast`): add
`w-max max-w-[calc(100vw-2rem)]` and use `rounded-lg` for `rounded-full`. Not tried.
Picture: `shots/toast-360.jpg`.

**Minor 2. Empty festival page.** `/occasions/diwali/`, 360 and 1280 px. It says "Nothing matches
Diwali yet", "Take one filter off" and "Clear all: 26 pieces", though the buyer chose no filter.
Nothing on the site links to it, but it is in the sitemap, with `navratri` and `ganesh-chaturthi`
(those two were not opened; same template). Smallest repair: when the only filter is the page's own
occasion, say "No Diwali pieces yet" with "See all pieces". `src/components/shop/FilterBar.tsx`
(empty state, about line 204). Picture: `shots/diwali-360.jpg`.

**Nit 1.** "Filter and sort (1)" on a type or occasion page counts the page itself.
`src/components/shop/FilterBar.tsx`, line 155.

**Nit 2.** At 1280 px, Contact and 404 keep a narrow column against the left of a wide page, while
cart and policy pages centre theirs. `src/pages/contact.astro`, `src/pages/404.astro`.

## As one shop

Headings, buttons, prices, notes and error marks are consistent. The two headers (Menu and cart;
"Back to shop" at checkout) are as designed.

Three things that most make it look unfinished or generated, leaving the owner's markers aside:

1. The oval three-line "added" message (Minor 1).
2. Festival pages that answer with filter language (Minor 2).
3. The product page asks twice for a custom conversation, one block under the other ("Want a small
   change?", then "Want something made new?"), and repeats the second on Contact. It matches the
   approved mockup, so this is a suggestion for later, not a drift.

## `npm run check:ui` (5.9/10, 57 findings)

| Group | Matters? |
| --- | --- |
| Tick box contrast 1.17:1 (2) | No. The tick is drawn only when checked, ivory on umber |
| Photo count contrast 1.95:1 (1) | No. It is a caption on ivory; the tool paired it with umber |
| Placeholder contrast 2.54:1 (2) | No. Framework default; no field in `src` sets a placeholder |
| Inputs with no label (9) | No. The six in `src` are wrapped by a label, tied by `for`, or the hidden trap; three are mockups |
| Font families, sizes, spacing | No. Fallback stacks and 1 to 2 px borders |
| "No skip link" | No. Both layouts have one |
| Hover, breakpoint and form-library heuristics | No. They count utility classes this site does not use |

The tool also scanned the local test build in `uat/`, which repeats findings. Excluding `uat/` and
`docs/design/mockups` would make the next run easier to read.

`/unslop`: not found in the project or user skills, so not run.

## Not checked or unproven

- Real Android phones, the Instagram and WhatsApp browsers, the keyboard open over forms, a screen
  reader, dark mode, reduced motion, focus rings by keyboard, the open menu.
- A running festival band, combos, reviews, products with choices: no data in the catalogue.
- Order failure states, pay screen at 200% text: relied on `work/L3-3/gates.md`.
- Closed pages (custom order, bulk, order status, payment link): not built here. Their `gates.md`
  files record mockup parity, and each says real phones and the script at Google are unproven; L4-1
  and L4-2 also say contrast was not measured again.
