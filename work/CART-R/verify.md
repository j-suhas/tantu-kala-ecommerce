# Verify: CART-R cart page restyled in the new tokens (18 Dec 2026)

Tier (D-112): UI task on a money page, device tester then look tester one after the other (`work/CART-R/tests/device.md`, `look.md`). No wildcard rounds (they run once at the release pass).

Round 1 found: device 0 Blocker, 0 Major, 5 Minor, 2 Nit; look 0 Blocker, 3 Major, 6 Minor, 3 Nit.

Money, before and after (builder and device tester, same carts, printed numbers): 1 item total 162; 3 items with one quantity changed, subtotal 702, coupon -140, total 562; coupon cart subtotal 1,098, coupon -219, total 879. For each: number shown, request sent to the fake sheet, pay screen, UPI link amount and sheet row all agree, `Match? = YES`. Also 486 gives 486 and 648 gives 519 around the coupon line; typed quantity 3 stays 3; 0, -2 and 2.7 become 1, 1 and 2; a stale sold-out item is dropped and an old price corrected with a note; a double tap and a reload on the pay screen give one order and one e-mail. Free delivery and a coupon field cannot be tested: `site.mjs` has free shipping at every size and the 20% coupon is automatic from a subtotal of 500.

Fixed by the lead on `task/CART-R-lead` (each with the tester's failing test now passing):
- Device: the footer e-mail link was wider than the screen at 200% text on every page (my footer round 1 changed `anywhere` to `break-word`); it wraps again. This also clears the old `fix1-device` DEV-3 failures: their `test.fail` marks are removed.
- Device: the PIN hint had lost its green and terracotta tones to the restyle; `:where(.ct-hint)` gives the tone classes back their say.
- Look LOOK-1 (Major): placeholder text was the browser grey (2.30:1 on ivory, 1.96:1 on sand); it uses the muted token with opacity 1.
- Look LOOK-2 (Major): the pay screen drew boxes inside the pay card; the UPI group, "After you pay" and the WhatsApp group are now separated by rules, and the copy rows are hairline rows. I read the 360 px screenshot after the change.
- Look LOOK-3 (Major): a Floor 9 buzzword and an emoji in the coupon nudge; it now reads "Add ₹338 more to get an extra 20% off."
- The empty cart "Browse rakhis" button opens `/shop/`.

Checks after the fixes: build 40 pages; 355 unit tests; UAT 39 pass, 0 fail, 2 todo; seo-lint 0 errors, 1 old warning; URL registry, deps, content, scope and personal-data checks OK. Browser specs on android-small (order flow, cart, device, layout, a11y, look, F-3, F-4, FIX-1) 70 pass, 13 skipped for other projects; iphone (order flow, cart, look) 6 pass, 3 skipped.

Waived on the record (design-gates Reflex tier and V1 behaviour kept on purpose, because the new checkout in R3 replaces this page, D-110): five emoji used as icons; thank-you confetti in V1 colours crossing the heading for about 3 seconds; no minus and plus stepper and no notice icon from the patterns sheet; the busy "Placing order…" button at 2.8:1 without `aria-busy`; the Remove link on its own line at 360 px; two identical terracotta buttons on the pay screen; a blank right band at 768 px; the old V1 colour names stay in Tailwind because other pages still use them.

Carried to ticket 67: after removing the last item with Enter focus drops to the page body; with JavaScript off `/cart/` is a title over nothing; the new total is not announced to screen readers; the Place order focus ring matches the button fill (it passes 3:1 against the card); the UPI id wraps mid-word at 320 px and 200% text. Two claims with no file behind them to confirm with the owner: "usually within a few hours" and the struck-through ₹79 delivery price (`strikethroughFrom` in `site.mjs`).

Not covered: a real phone, iPhone Safari, a real screen reader, the on-screen keyboard with the sticky pay bar open, a server-failure message, the test Google Sheet.

Result: PASS
