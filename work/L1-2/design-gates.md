# Design gates: L1-2 product page

Measured with `work/L1-2/measure.mjs` on the built site (evil-eye-flower-rakhi-blue, and pastel-flower-rakhi-blue as the sold-out case).

## Floor
- No sideways scroll: overflow 0 at 320, 360, 412, 768 and 360 with 200% text, both pages.
- Tap targets: 0 under 43.5 px (links, buttons, inputs) at all widths. Chips 44, stepper 44, thumbnails 48, Add to cart 48.
- Contrast: every text run against its nearest solid background, 0 failures (4.5 small, 3 large). Small terracotta text uses `--text-terracotta`; muted, sage via the text tokens. Focus ring umber 3 px: 10.5:1 on ivory (script output `focusRingUmberOnIvory`), on sand see the script line.
- Type: only rem tokens. Sizes seen at 360: 14 (chips, crumbs, was-price, discount pill: labels), 16 (all body, status, delivery, notes), 18, 24/26 (price, h2), 32 (h1). No size under 14.
- 200% text emulation: `document.documentElement.style.fontSize = '200%'` at 360 px (everything is rem, so this is what a browser text-size setting does). Overflow 0, no tap target under 44, 0 contrast failures. Not a real device setting.
- Works with JavaScript off (spec): page, gallery, Add button visible; plus/minus hidden until the script runs.
- Reduced motion: no animation or transition added.

## Reflex
- No emoji, gradients, shadows, hover lift. Related cards on one sand band, product on ivory. Left aligned. No invented facts: no size, weight, "no metal", reviews, stock counts; delivery text from config; "pure cotton" line from V1 removed (not in data).

## Finish
- Breadcrumb at 360: tops 116,116,160 (Home / Rakhis on line one, the product name on line two); no lone slash starts a line (the separator belongs to the crumb before).
- One image: one picture, no thumbnails, no hint, strip not focusable. More images: thumbnail links, no "Photo 1 of N" text.
- Screenshots read: `work/L1-2/shots/*-360.png`, `*-768.png`, `*-360-200pct.png`.
- Waiver: none.
