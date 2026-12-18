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
| saffron | terracotta | accent fills and large text; small-text uses of it (404, about, cart) were already accents |

Ruling: V1 uses opacity classes (`text-ink/70`, `bg-sand/60`) in many places. Tailwind cannot apply an alpha to a `var(--hex)` colour, so `tokens.css` also holds `--*-rgb` channel values and the config reads `rgb(var(--x-rgb) / <alpha-value>)`. Checked in the built CSS: `text-ink/70` becomes `rgb(var(--charcoal-rgb) / .7)`. Cost if wrong: two lists to keep in step.

Ruling: the `unicode-range` values in `fonts.css` are the standard Google latin and latin-ext ranges, written from the known stylesheet and not re-downloaded (the brief says download nothing). Cost if wrong: a glyph in a rare range falls back to Georgia or system-ui.

Ruling: element rules (h1 to h3 sizes, focus ring, body size) live in `global.css` under `@layer base`, not in `tokens.css`, because Tailwind's reset would otherwise override them. `tokens.css` holds variables, the skip link and the one fade.

Ruling: `public/_headers` is not edited (lead only). In the `Content-Security-Policy` line, `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com` becomes `style-src 'self' 'unsafe-inline'`, and `font-src 'self' https://fonts.gstatic.com` becomes `font-src 'self'`.

Ruling: V1 small text with low opacity (`text-ink/60`, `/50`, `/40`) can fall below 4.5:1 on ivory. It is unchanged from V1 and left for the page restyle tasks. Cost if wrong: contrast findings in the V1 cart until it is restyled.
