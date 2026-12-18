# F-4 design gates (header, menu, footer, breadcrumbs)

Evidence: `work/F-4/measure.mjs` output (7 pages x 4 widths, JavaScript off) and screenshots in `work/F-4/shots/` (read at 360 px).

## Floor
- No sideways scroll at 320, 360, 412, 768 on `/`, about, cart, contact, shipping-returns, a product, 404: scrollWidth equals clientWidth in all 28 runs.
- Tap targets: menu button, every menu link, cart link, every footer link are at least 44 px tall (0 elements under 44 in all runs).
- Menu works with JavaScript off: native `<details>`; all three links visible when open, panel as wide as the screen.
- Header height 64 px at every width.
- Focus ring: the global `:focus-visible` rule in `global.css` covers `summary` and `a` (token colour).
- Contrast: only token pairs (umber/ivory, charcoal/sand, text-terracotta/ivory) already measured in tokens.css.
- 200% text (CSS zoom 2 at doubled viewport, equal to 320 and 360 px at 200%): logo not cut (scrollWidth <= clientWidth), logo and buttons do not overlap, no sideways scroll, header stays one row (128 px = 2 x 64).

## Reflex
- No gradients, shadows, emoji or invented copy in the new components. Wordmark is plain Fraunces text; the `[OWNER]` marker lives in a code comment only (D-114).
- Footer shows only what `site.mjs` holds; the old "Secure UPI payment" and tagline lines were not in the mockup and were dropped (waived: fewer claims).
- No payee-note link (page does not exist).

## Finish
- Separator in the breadcrumb belongs to the crumb before it (`::after`), so a wrap never leaves a lone "/" at line start; crumbs allow `overflow-wrap: anywhere`.
- Header wraps (`flex-wrap`) instead of clipping, so a larger logo or larger text moves actions to a second row rather than overlapping.
- Reduced motion: no animation or transition was added.
- Not verified: Escape closing the menu (not possible without JavaScript; accepted in the mockup note), real phone, screen reader.
