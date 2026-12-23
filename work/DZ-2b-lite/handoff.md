# Handoff: DZ-2b-lite

Redrew `docs/design/mockups/homepage.html` and `product-detail.html` from the patterns sheet. Evidence and gates: `work/DZ-2b-lite/design-gates.md`. Both pages are proposals until the owner approves.

- Home: hero (one photo, one button), 3 collection tiles (one large), products second, short story band, footer.
- Product: gallery, tag chips, price and status, size/delivery/shipping gaps, stepper and Add to cart, tweak-or-custom switch, sold-out state with a WhatsApp notify link, related products.
- 14 `[OWNER]` markers (list in the hand-back). No `src/` or other mockup touched; `patterns.html` not edited.
- Not done: 200% text size, a real device, real Fraunces/Karla widths, contrast recomputed.
- Hook blocks: one, a shell command with `2>/dev/null` (retried without it).

## Lesson for the lead
A mockup that opens from disk and uses only real photos exposes gaps (no jewellery, decor or second photos) that a drawn placeholder would hide. Also, a width and height attribute on an img overrides `aspect-ratio` unless CSS sets `height: auto`; the first measure showed pages three times too tall. Measure before you look.
