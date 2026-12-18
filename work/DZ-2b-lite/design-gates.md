# Design gates: DZ-2b-lite (homepage.html, product-detail.html)

Measured with `work/DZ-2b-lite/measure.mjs` (Playwright 1.66 from the main checkout's node_modules, local file pages, fonts fall back to Georgia and system-ui). Screenshots at 360 px: `homepage-360.png`, `product-detail-360.png`.

## Floor

| Gate | Result | Evidence |
| --- | --- | --- |
| No horizontal scroll 320 to 412 | Pass | scrollWidth equals clientWidth on both pages at 320, 360, 412 and 768; no element past the right edge (the swipe strip is the only intended sideways scroll, and it is clipped to its box) |
| Tap targets 44 px | Pass | 0 links, buttons, inputs or summaries under 43.5 px on either page at all four widths (menu-panel links are 48 px, measured by CSS, not by script as the panel is closed) |
| Text size | Pass against the sheet, not against the brief's 16 px line | Body, buttons, prices, names, inputs: 16 px or more. Smaller text is only labels from the sheet (D-90, at least 12): 14 px for `[OWNER]` markers, chips, breadcrumb, notes, availability, tile captions, footer headings. 0 elements under 14 px on either page. The brief says "no text under 16 px"; the sheet itself uses 14 px labels. Lead to rule. |
| Contrast | Pass by token | Only D-89 text shades are used for small text (umber, charcoal, muted, text-terracotta, text-sage). Brand terracotta, sage and mustard are never text or button fills. Ratios are taken from the sheet notes (umber on ivory 10.7:1); I did not recompute them |
| Focus visible | Pass | One 3 px umber ring on every link, button, summary and input; ivory on the dark story band |
| Reduced motion, no hover-only, no 100vh | Pass | No animation or transition at all; no hover rules; hero uses an aspect ratio |
| Invented facts | Pass | Grep for "Loved this week", "Handmade in India", "Ships in", "In stock", "3-5", "tantukala@upi", "No metal", "curated": 0 hits in the page body (2 hits are comments quoting the banned list). Names, prices and short line are from `src/data/products.json`. Email, Instagram and WhatsApp are from `src/config/site.mjs`. Gaps are `[OWNER]` markers |
| Real photos, meaningful alt | Pass | All 13 photos are from `public/images/products/`, 0 broken at four widths; alt describes the piece. Jewellery, decor and second-gallery photos do not exist, so they are dashed placeholders with an `[OWNER]` marker (they must not ship, PG-1) |
| Card in card, stacked sticky bars | Pass | Tiles and cards are single links. The tweak hint and the custom-order block are siblings. No sticky element at all |
| Tokens only | Pass with notes | Colours, spacing, radius all from the sheet's tokens. Raw values left: 2 px and 3 px borders and outlines (sheet), the 26 px and 18 px logo size, 22 px stepper glyph (sheet), 1.5 px borders (sheet), a 560 px hero text cap and 1120 px page cap. The sheet's 2, 6, 10, 21 and 22 px spacing leftovers are not copied (I used the 4 px and 8 px tokens), apart from the stepper glyph. The logo drops to 18 px under 340 px wide so it does not clip at 320 |
| Copy | Pass | No buzzwords (grep above) |

Widths (px), page height at 360 / first button top at 360: home 3548 / hero button at 519 (below the 64 px header, inside a 640 px phone screen minus browser bars: tight, see risks). Product 3317 / Add to cart at 1243 (3 phone screens down; the price, status and facts come first by design).

## Reflex

- Template (hero, three equal cards, CTA, four-column footer): not used. The home runs ivory hero, sand collections band with one large tile and two small (unequal), ivory products, an umber story band, then the sand footer. Sections differ in background, height and gap.
- Left-aligned text everywhere; no centred blocks. Under 80 words before the first action (hero: 18 words and the button).
- No icons in rounded squares, no gradients, no shadows, no emoji, no uppercase micro-labels, no accent word in a heading, no sign-up section: the page closes on a story and the custom-order button.
- Photo register: real product photos in studio setting for cards, same crops (1:1 cards, 4:3 tiles, 4:5 story).
- Waive: none.

## Finish

- Line length: hero and story text capped at 34 em and 560 px (about 50 characters).
- Heading spacing: more above than below on every section (48 px above, 16 px below).
- Price at arm's length: 26 px Fraunces on the product page.
- Empty, loading, error states: only sold out is drawn (the brief's ask). Added-to-cart toast, quantity error and no-photo are the sheet's and are not redrawn here.
- In-app browser: no popups, no sticky bars, no `100vh`, the menu is a native `details`. Risk: the gallery thumbnail links jump to `#p2`; in Instagram's browser a hash jump may also move the page a little. The swipe strip itself works without them. Not tested on a device.
- Keyboard open (product page): the quantity field sits in the normal flow with nothing sticky around it. Not tested with a real keyboard; no script here.
- 200% text: not measured. Honest gap.
- Header at 320 with real Fraunces: not measured (font not loaded here); logo shrinks to 18 px under 340 px.

## Critique (1 to 5)

Purpose 4, Hierarchy 4, Specificity 4 (real rakhi photos, made-to-order language), Restraint 4, Mobile 4, Truth 4. Weakest: Specificity on the home, because two of the three collection tiles are placeholders until jewellery and decor photos exist; the fix is the owner's photos (marker left).

## Composed sections the patterns sheet lacks

1. Hero (photo, one line, one button).
2. Collection tile (large and small versions, photo plus caption, one link).
3. Making-story band (dark band, photo and text, button).
4. Gallery (swipe strip, thumbnail links, count line, placeholder slot).
5. Tag chip as a link (the sheet chip is a filter button with `aria-pressed`).
6. Tweak-or-custom switch (quiet hint line plus a sand block).
7. Purchase block (price row, status, facts list, stepper plus Add to cart) and sold-out block with the notify link.
8. Facts list (size, delivery, shipping as a definition list).
9. `[OWNER]` marker (dashed pill, used 14 times, 8 on the home and 6 on the product page; worth a shared style).
10. Section bands (sand and umber backgrounds), plus a related-products section.

## Things the patterns sheet gets wrong or lacks (not edited)

- The sheet's header logo is 21 px and its badge, card and tile offsets use raw values (2, 6, 10 px); it also lists 12 px text (card availability), which this redraw raised to 14 px.
- No discount or struck-price slot on the card (the sheet admits this).
- Its footer email and handle (`hello@tantukala.in`, `@tantu.kala`) differ from `site.mjs` (`tantu.kala@gmail.com`, `tantu_kala_`). I used `site.mjs`.
- Breadcrumb: the separator wraps onto a new line before the current page ("/ Flower Evil Eye...") on a narrow phone.
- The sheet has Jewelry/Decor spelling in the menu; the taxonomy file says Jewellery, Home decor. I used the taxonomy.
