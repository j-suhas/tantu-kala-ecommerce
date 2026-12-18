# Rulings: F-3

Ruling: type scale. The sheet's sizes are the mobile values; DESIGN-SYSTEM sizes apply from 1024 px. This is the lead's ruling, held in `tokens.css` as `--text-*` with a `min-width: 1024px` block (display 40/56, h1 32/40, h2 26/28, h3 18/20; body 16, small 14, label 12). The mobile display 40 is mine, because the sheet has no display size. Cost if wrong: one number in one file.

Ruling: V1 colour aliases (Tailwind config only, removed in the cart restyle task). They keep V1 pages building on the new palette:

| V1 name | Points at | Why |
| --- | --- | --- |
| maroon | umber | headings, primary buttons |
| cream | ivory | page background |
| ink | charcoal | body text |
| sand | sand | same |
| henna | text-terracotta | used as small link and hover text, so it needs the D-89 shade |
| leaf | text-sage | used as small text and as badge fill with light text |
| saffron | text-terracotta (`#9A4D2C`) | changed in fix round 1 (ruling F3-R7); it was brand terracotta, which fails 4.5:1 for small text and for small white text on a fill |

Ruling: V1 uses opacity classes (`text-ink/70`, `bg-sand/60`) in many places. Tailwind cannot apply an alpha to a `var(--hex)` colour, so `tokens.css` also holds `--*-rgb` channel values and the config reads `rgb(var(--x-rgb) / <alpha-value>)`. Checked in the built CSS: `text-ink/70` becomes `rgb(var(--charcoal-rgb) / .7)`. Cost if wrong: two lists to keep in step.

Ruling: the `unicode-range` values in `fonts.css` are the standard Google latin and latin-ext ranges, written from the known stylesheet and not re-downloaded (the brief says download nothing). Cost if wrong: a glyph in a rare range falls back to Georgia or system-ui.

Ruling: element rules (h1 to h3 sizes, focus ring, body size) live in `global.css` under `@layer base`, not in `tokens.css`, because Tailwind's reset would otherwise override them. `tokens.css` holds variables, the skip link and the one fade.

Ruling: `public/_headers` is not edited (lead only). In the `Content-Security-Policy` line, `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com` becomes `style-src 'self' 'unsafe-inline'`, and `font-src 'self' https://fonts.gstatic.com` becomes `font-src 'self'`.

## Fix round 1 (18 Dec)

Ruling F3-R6: type tokens do not reach V1 pages. V1 pages keep their Tailwind size classes until the page tasks (F-4, L1-1b, L1-2, L8-1) rebuild them with token classes. Not a defect now. Headings are set to weight 600 in the base layer (patterns.html).

Ruling F3-R7: `saffron` points at `#9A4D2C` (D-89). Brand terracotta `#B5603A` stays only in the new token name for large fills. Cost if wrong: V1 buttons and the promo bar look browner; contrast is 6.05:1 for white on the fill.

Ruling F3-R8: faded ink text (`text-ink/40`, `/50`, `/60`) that colours text became `text-ink/75` (6.21:1 on ivory, 6.57 on white, 5.90 on sand cards). 15 class edits in 7 files (cart, contact, index, shipping-returns, PriceTag, ProductCard, `checkout.ts`). `checkout.ts` is outside the lead's file list, but the cart strike-through price and PIN hint are set there and the cart test cannot pass without it. The cart "Free shipping" badge fill went from `bg-leaf/15` to `bg-leaf/10` (5.09:1).

Ruling F3-R9: the rupee sign U+20B9 is removed from every latin-ext `unicode-range`, so it comes from a system font. Checked with `work/F-3/rupee-in-font.mjs` (canvas width against two different fallbacks): `karla-normal-latin-ext` does not draw it; `fraunces-normal-latin-ext` DOES. So Fraunces prices (the product page price) now show the rupee in the system font, not Fraunces. Cost if wrong: a slightly different rupee next to a Fraunces number, against 59 KB on every page.

Ruling F3-R10: focus ring on dark fills is `--focus-on-dark` (ivory), 10.68:1 on umber and 5.48:1 on `#9A4D2C`. Applies inside `footer`, `.on-dark`, `#cutoff-banner`, `.bg-maroon` and `.bg-saffron`.

Ruling F3-R11: `--header-h` is 92px (today's measured header, the larger value); F-4 should set it to 64px when the header becomes 64px. `main` and every `[id]` get `scroll-margin-top: var(--header-h)`.
