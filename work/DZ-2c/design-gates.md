# design-gates: DZ-2c (shop listing, about, contact, 404, shared header fix)

Measured with `work/DZ-2c/measure.mjs` (Chromium via Playwright, fonts fall back to Georgia and system-ui because the mockups load no font files). Pages built by `work/DZ-2c/gen.mjs` from `src/data/products.json`. Screenshots read: shop top and open-filter state and states 2 and 3 at 360, about at 360 and 768, contact at 360, 404 at 360, header at 200% at 360 (`catalog-nav-360-200pct-top.png`). Not read: contact at 768, 404 at 768, 412 and 320 images (measured only).

## Floor
| Gate | Result | Evidence |
| --- | --- | --- |
| Contrast and focus | Pass (by token, not recomputed per run; `--muted` on sand estimated near 4.8:1, only used for dimmed chips and the mockup note) | all text uses the D-89 text tokens; focus ring rule on a, button, summary, input, select |
| No horizontal scroll 320 to 412 and 768; text under 12 px | Pass | scrollWidth = clientWidth at 320, 360, 412, 768 on all four pages and patterns; 0 elements wider than the viewport; 0 text runs under 12 px (smallest is 14 px) |
| Tap targets under 44 px | Pass | 0 links, buttons, selects or summaries under 43.5 px at all four widths on all four pages (menu panel excluded, as in DZ-2b-lite) |
| Reduced motion, hover-only, `100vh` | Pass | no motion, no hover rules, no `100vh` |
| Invented facts | Pass, with markers | see `handoff.md` table; response time left out because config has none; "deliver across India" was cut because no file says it |
| Photos | Pass | 26 of 26 catalog photos load (0 broken) at all four widths; 1 photo on About (real, from `public/images/products/`); the making photo is a labelled empty frame |
| Card in card, two sticky bars | Pass | none; nothing is sticky |
| Tokens only | Pass | the CSS holds only the token variables; sizes used: 14, 16, 18, 22, 26, 32 px; no new colours or fonts |
| Placeholder copy, buzzwords | Pass | `prose-lint` with `--extra docs/truth/VOICE-never.txt`: 0 errors, 0 warnings on all four pages and `patterns.html`. Six catalog descriptions used "exquisite", "vibrant" or "curated", so their alt text is shortened to plain facts (see `gen.mjs`) |

## Header and breadcrumb fix (the look tester's findings 1 and 2)
- At 200% text (every element's font-size doubled, 360 px): logo whole (`scrollWidth <= clientWidth`), no overlap between logo and buttons, buttons on a second row, header 129 px tall, no sideways scroll. Same at 320: header 121 px, nothing cut. Before: logo 302 px in a 138 px box (look.md finding 1).
- Breadcrumb: the slash is now on the end of the item before it, so no line can begin with it. Real wrap check at 360 with a long name was drawn on the product page earlier; here the crumbs are short and sit on one row (measured: 1 row on all four pages). The product-detail breadcrumb is not redrawn (out of scope).
- The sheet (`patterns.html`) has the same fix and a new section "Filter bar, sort and empty results".

## Reflex
- Hero + three equal cards: not used. About has one large crafts block (photo) and two plain rows, not three equal tiles.
- Icon tiles, gradients, glow, glass, shadows, tracked uppercase, emoji: none.
- Same gap everywhere: sections use different gaps (48 px between About sections, 24 px inside blocks) and backgrounds (ivory, sand blocks, sand footer).
- Centred everything: everything left aligned.
- Email sign-up closing section: none.
- Waive: none needed. One watch item: the numbered circles in About's order steps are the only decoration; kept because the order is a real sequence.

## Finish
- Line length: prose 34em max (about 60 characters).
- Image crops: all grid photos 1:1 with `object-fit: cover`.
- Shop states drawn: default, filter panel open with two chips chosen, dimmed zero-count chips with a visible reason, "Also good for" group, empty results, sold-out card (last, no price because the catalog has none).
- In-app browser: nothing opens a popup or script; the filter panel is a native `details`; chips are links; the select is native. Not tested on a real device.
- Heading spacing: more above than below on every section heading.
- Doubled-text checks: 320 and 360 only, via emulation (not a browser text-size setting).

## Critique (1 to 5)
Purpose 4 · Hierarchy 4 · Specificity 3 · Restraint 4 · Mobile 4 · Truth 4.
Weakest: Specificity, because About holds three owner markers where the real story and making photo should be. Fix: the owner supplies a making photo and one line each for macramé and pipe cleaner.

## Decisions I made (rulings, for the lead to confirm)
1. Filters sit in a closed native `details` ("Filter and sort") on every width. Reason: ten chips take about 400 px at 360, which pushes the first piece off the screen. Cost: on a desktop the chips are one tap away, not always visible (the island can open it on wide screens; zero-JS cannot).
2. Dimmed chips link to the visible reason line instead of showing a popup.
3. Empty-state buttons follow LLD-03 literally, including "Remove Jewellery: 0 pieces", drawn dimmed and not tappable. A cleaner rule for the build: hide a remove button whose result is 0.
4. The three unapproved type labels share one `[OWNER]` marker that names all three, to keep the chip row readable. Occasion labels are festival names; `taxonomy.mjs` says they are placeholders too, so the owner may want to approve them in the same pass.
5. "Sort by" offers Featured and the two price orders. LLD-03's "Newest" is left out because the catalog has no date field (assumption: `grep addedOn` found 0 hits).
6. Footer: "Contact on WhatsApp" became "Contact" (it must reach the new Contact page), "Shipping & returns" added (it is in the real nav), and "Say hello" is part of the one grid. `homepage.html` and `product-detail.html` still carry the old footer and were not touched.
