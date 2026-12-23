# Task brief: CART-R, cart page restyled in the new tokens

- Requirement IDs: CHK-1 (display only, behaviour unchanged), NFR-2, NFR-9; hard rule 5
- Decisions: D-105, D-110 (the V1 cart and checkout stay as they work; the new checkout is R3), D-112, LLD-01 section 3.2
- Role: frontend (tk-frontend)   Release: R1   Risk: medium (money sits on this page: the total shown must not change)   Size: M
- Branch: `task/CART-R-cart-restyle` (created by the lead after F-4 merges; first command `git switch task/CART-R-cart-restyle`)
- Files to change: `src/pages/cart.astro`, `src/styles/global.css` (only to delete the V1 colour aliases once nothing uses them), `tailwind.config.mjs` (same), `src/scripts/*` (class names only if the script builds markup; behaviour unchanged)
- Files NOT to touch: `src/lib/*` (cart, order, pricing, coupon), `apps-script/*`, `src/data/*`, `package.json`, `.claude/`, `.github/`
- Read first: `work/F-3/rulings.md` (alias map), `docs/design/mockups/cart-checkout.html` (older mockup: use the patterns sheet for the look; behaviour is the existing page), `src/pages/cart.astro`, the V1 order flow spec `e2e/core-order.spec.mjs`

## What to produce

1. The cart page in the new look using only token names; remove the V1 colour aliases from the Tailwind config once Grep shows no template uses them (list the Grep result).
2. No behaviour change: totals, coupon, delivery, personalisation, UPI step and error messages stay as they are. Display only.
3. Fix what the F-3 testers report on the cart (read `work/F-3/tests/*.md` when it exists).
4. Because money sits on the page: the full 5-tester pass is NOT needed (display only), but run the end-to-end order spec on all four projects, one project at a time, and the FIX-1 specs that touch the cart.

## Rules and acceptance

- [ ] The order flow spec passes on `android`, `android-small`, `iphone` and `desktop`; the FIX-1 cart specs pass; Vitest and UAT tests pass; `check-pii`, `check-deps`, `check-scope`, `check:seo` pass.
- [ ] A before and after of the total shown for the same cart (three carts: one item, two items with a coupon, a combo) prove the numbers are identical.
- [ ] No horizontal scroll at 320 to 768; tap targets at least 44 px; screenshots at 360 read; gates and handoff written.
- [ ] If a hook blocks you, stop and quote it.
