# Handoff: CART-R, cart restyle

Branch `task/CART-R-cart-restyle`. Display only.

## What changed
- `src/pages/cart.astro`: now on `StoreLayout` (breadcrumb Home / Cart), same title, description and canonical. All ids, names and strings unchanged. Look comes from a `<style is:global>` block with `ct-` classes, tokens only (umber, sand, ivory, charcoal, muted, text-terracotta, text-sage; sizes `--text-*`; 3rem inputs and buttons, 44 px tap targets, 8 px radius, error text with an icon and the 3 px border from `aria-invalid`).
- `src/scripts/checkout.ts`: class names only (cart rows, qty, Remove, thumb, free-ship text, PIN hint tones). No logic touched.

## Before and after (same three carts, android-small; `work/CART-R/cart-r.spec.mjs`)
Identical before and after, line for line:
- 1 item: subtotal 162, no coupon, shipping 79 struck + FREE, total 162, UPI 162, sheet 162, Match YES
- 3 items, first qty changed to 2: subtotal 702, coupon -140, total 562, UPI 562, sheet 562, YES
- coupon cart: subtotal 1,098, coupon -219, total 879, UPI 879, sheet 879, YES

## Measured
- No sideways scroll at 320, 360, 412, 768 and at 200% text (360).
- Contrast, cart and pay screens at 360: lowest text pair 4.68:1 (text terracotta on sand); none under 4.5. Focus ring umber 3px.
- Tap targets: qty 47 px, Remove 44 px, buttons 48 px+, at 200% text Remove 120x44, qty 128x47; pay screen buttons all >= 44.
- 200% text pay screen with the UPI id: nothing outside the screen, no clipped box.

## Checks
core-order spec on android-small, android, iphone, desktop: pass. f3-device: 3 pass. fix1-device android-small: 38 pass, 1 fail (below). Vitest 355 pass, UAT 39 pass, build, check:pii, deps, scope pass, seo 0 errors (1 old title-length warning).

## Not done / open
- V1 colour aliases NOT removed: Grep shows `maroon/cream/ink/henna/saffron` still used by `CutoffBanner.astro`, `HowItWorks.astro`, `BaseLayout.astro`, `shipping-returns.astro`, `global.css` (buttons, body, headings). None are in my file list. The cart no longer uses any. Ruling: keep them until those files are restyled. Cost if wrong: a later small task.
- fix1-device `DEV-3 200% text at 320px: /cart/` fails (sw 352 vs 321). `/contact/` gives the same 352 and no element reaches past the screen, so it comes from the shared header or footer at 200% and 320 px, not the cart. (That test asserts the cart passes; it needs the lead's view.)
- e2e/ is outside my write scope: the spec stays in `work/CART-R/` (run with `--config work/CART-R/pw.config.mjs`). Hook: "Blocked by Tantu Kala guardrails: e2e/cart-r.spec.mjs is outside tk-frontend's write scope (see AGENT-WORKFLOW §2)."
- Not seen: a real phone, iPhone Safari rendering of the cart, the sticky pay bar in a normal (non full-page) screenshot.

## Lesson for the lead
Concept: a restyle of a money page is proven by running the same carts before and after and comparing printed numbers, not by looking. Check: the CSS I add must not fight the `hidden` class the script toggles (a rule that sets `display` beats it), so each display rule is written `:not(.hidden)`. Mistakes made: first draft lost the numbered list (Tailwind reset), caught only by reading the screenshot; full-page screenshots show the sticky header and pay bar mid-page, which is an artifact, not a bug.
